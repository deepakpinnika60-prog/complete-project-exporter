import type { RequestUser } from "./requestAuth.server";
import { reminderSaveError } from "./auraMaxReminders";
import {
  decodeWorkspace,
  encodeWorkspace,
  MAX_RULE_PREFIX,
  MAX_SECRET_LIMIT,
  MAX_WORKSPACE_PREFIX,
  SERVER_ONLY_KINDS,
  workspaceBodySchema,
  type WorkspaceRecord,
} from "./auraMaxWorkspace";

export async function ownedWorkspaceRecord(
  user: RequestUser,
  id: string,
  kind: "conversation" | "goal",
) {
  const { data, error } = await user.sb
    .from("memories")
    .select("id,content,created_at")
    .eq("user_id", user.userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("MAX couldn't read your workspace. Try again.");
  const row = data ? decodeWorkspace(data) : null;
  return row?.kind === kind ? row : null;
}
export async function validateWorkspaceLinks(
  user: RequestUser,
  conversationId?: string,
  goalId?: string,
) {
  if (conversationId && !(await ownedWorkspaceRecord(user, conversationId, "conversation")))
    return false;
  if (goalId && !(await ownedWorkspaceRecord(user, goalId, "goal"))) return false;
  return true;
}
export async function saveTaskWorkspace(
  user: RequestUser,
  taskId: string,
  conversationId?: string,
  goalId?: string,
) {
  if (!conversationId && !goalId) return;
  const { error } = await user.sb.from("memories").insert({
    user_id: user.userId,
    content: encodeWorkspace({
      kind: "link",
      taskId,
      conversationId: conversationId ?? null,
      goalId: goalId ?? null,
    }),
  });
  if (error) throw new Error("MAX couldn't save this task's conversation.");
}
export async function workspaceRequest(user: RequestUser, raw: unknown): Promise<Response> {
  const parsed = workspaceBodySchema.safeParse(raw);
  if (!parsed.success)
    return Response.json({ error: "Check the workspace details and try again." }, { status: 400 });
  const body = parsed.data;
  const db = user.sb;
  const fail = () =>
    Response.json(
      { error: "MAX couldn't save or load your workspace. Try again." },
      { status: 503 },
    );
  if (body.op === "links") {
    if (!body.taskIds.length) return Response.json({ records: [] });
    const { data, error } = await db
      .from("memories")
      .select("id,content,created_at")
      .eq("user_id", user.userId)
      .like("content", `${MAX_WORKSPACE_PREFIX}%`)
      .or(body.taskIds.map((id) => `content.like.%${id}%`).join(","))
      .limit(1000);
    return error
      ? fail()
      : Response.json({
          records: (data ?? [])
            .map(decodeWorkspace)
            .filter((r) => r?.kind === "link" && body.taskIds.includes(r.taskId)),
        });
  }
  if (body.op === "list") {
    const { settleMaxReminders } = await import("./auraMaxReminders.server");
    try { await settleMaxReminders(db, user.userId); } catch { return fail(); }
    const { data, error } = await db
      .from("memories")
      .select("id,content,created_at")
      .eq("user_id", user.userId)
      .or(`content.like.${MAX_WORKSPACE_PREFIX}%,content.like.${MAX_RULE_PREFIX}%`)
      .not("content", "like", '%"kind":"link"%')
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(body.offset, body.offset + 49);
    if (error) return fail();
    const rows = data ?? [];
    return Response.json({
      records: rows.map(decodeWorkspace).filter(Boolean),
      rules: rows
        .filter((r) => r.content.startsWith(MAX_RULE_PREFIX))
        .map((r) => ({
          id: r.id,
          text: r.content.slice(MAX_RULE_PREFIX.length),
          created_at: r.created_at,
        })),
      hasMore: rows.length === 50,
    });
  }
  if (body.op === "reset") {
    // Reset MAX: the owner typed the confirmation. Only this account's MAX tasks, files and saved MAX items go.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const paths: string[] = [];
    for (let batch = 0; batch < 500; batch++) {
      const { data, error } = await supabaseAdmin
        .from("max_tasks")
        .select("id,artifacts,inputs")
        .eq("user_id", user.userId)
        .limit(100);
      if (error) return fail();
      if (!data?.length) break;
      for (const row of data)
        for (const file of [row.artifacts, row.inputs].flatMap((v) => (Array.isArray(v) ? v : []))) {
          const path = file && typeof file === "object" && "path" in file ? file["path"] : null;
          if (typeof path === "string" && path.startsWith(`${user.userId}/`)) paths.push(path);
        }
      const { error: removeError } = await supabaseAdmin
        .from("max_tasks")
        .delete()
        .eq("user_id", user.userId)
        .in("id", data.map((row) => row.id));
      if (removeError) return fail();
    }
    for (let i = 0; i < paths.length; i += 100)
      await supabaseAdmin.storage.from("max-artifacts").remove(paths.slice(i, i + 100));
    const { error } = await supabaseAdmin
      .from("memories")
      .delete()
      .eq("user_id", user.userId)
      .or(`content.like.${MAX_WORKSPACE_PREFIX}%,content.like.${MAX_RULE_PREFIX}%`);
    return error ? fail() : Response.json({ ok: true });
  }
  if (body.op === "secret_save") {
    // The value is encrypted here; the row only ever holds ciphertext.
    const { count, error: countError } = await db
      .from("memories")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.userId)
      .like("content", `${MAX_WORKSPACE_PREFIX}{"kind":"secret"%`);
    if (countError) return fail();
    if ((count ?? 0) >= MAX_SECRET_LIMIT)
      return Response.json(
        { error: `You can keep up to ${MAX_SECRET_LIMIT} saved items. Delete one first.` },
        { status: 400 },
      );
    const { sealText } = await import("./maxSeal.server");
    const { data, error } = await db
      .from("memories")
      .insert({
        user_id: user.userId,
        content: encodeWorkspace({
          kind: "secret",
          type: body.type,
          label: body.label,
          site: body.site,
          username: body.username,
          sealed: await sealText(body.secret, user.userId),
        }),
      })
      .select("id,content,created_at")
      .single();
    return error || !data ? fail() : Response.json({ record: decodeWorkspace(data) });
  }
  if (body.op === "secret_reveal") {
    const { data, error } = await db
      .from("memories")
      .select("id,content,created_at")
      .eq("user_id", user.userId)
      .eq("id", body.id)
      .maybeSingle();
    if (error) return fail();
    const row = data ? decodeWorkspace(data) : null;
    if (row?.kind !== "secret")
      return Response.json({ error: "That saved item was not found." }, { status: 404 });
    const { openText } = await import("./maxSeal.server");
    const secret = await openText(row.sealed, user.userId);
    return secret === null
      ? Response.json(
          { error: "This item can no longer be read. Delete it and save it again." },
          { status: 409 },
        )
      : Response.json({ secret });
  }
  if (body.op === "invite" || body.op === "redeem") {
    const { inviteCode } = await import("./maxSeal.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = await inviteCode(user.userId);
    const mine = encodeWorkspace({ kind: "invite", code });
    const { data: used, error: usedError } = await db
      .from("memories")
      .select("id,content,created_at")
      .eq("user_id", user.userId)
      .like("content", `${MAX_WORKSPACE_PREFIX}{"kind":"referral"%`)
      .limit(1);
    if (usedError) return fail();
    const first = used?.[0] ? decodeWorkspace(used[0]) : null;
    const redeemed = first?.kind === "referral" ? first.code : null;
    if (body.op === "invite") {
      // The code is listed once so a friend's code can be checked against a real account.
      const { data: have, error } = await db
        .from("memories")
        .select("id")
        .eq("user_id", user.userId)
        .eq("content", mine)
        .limit(1);
      if (error) return fail();
      if (!have?.length) {
        const { error: insertError } = await db
          .from("memories")
          .insert({ user_id: user.userId, content: mine });
        if (insertError) return fail();
      }
      const { count } = await supabaseAdmin
        .from("memories")
        .select("id", { count: "exact", head: true })
        .eq("content", encodeWorkspace({ kind: "referral", code }));
      return Response.json({ code, joined: count ?? 0, redeemed });
    }
    if (body.code === code)
      return Response.json({ error: "That is your own code. Share it with a friend instead." }, { status: 400 });
    if (redeemed)
      return Response.json({ error: "You have already used an invitation code." }, { status: 409 });
    const { data: owners, error: ownerError } = await supabaseAdmin
      .from("memories")
      .select("user_id")
      .eq("content", encodeWorkspace({ kind: "invite", code: body.code }))
      .limit(5);
    if (ownerError) return fail();
    let real = false;
    for (const row of owners ?? [])
      if (row.user_id !== user.userId && (await inviteCode(row.user_id)) === body.code) real = true;
    if (!real)
      return Response.json({ error: "That code was not found. Check it and try again." }, { status: 404 });
    const { error } = await db
      .from("memories")
      .insert({ user_id: user.userId, content: encodeWorkspace({ kind: "referral", code: body.code }) });
    return error ? fail() : Response.json({ code, redeemed: body.code });
  }
  if (body.op === "save" && SERVER_ONLY_KINDS.includes(body.record.kind))
    return Response.json({ error: "This item cannot be saved from here." }, { status: 400 });
  let prior: WorkspaceRecord | null = null;
  if ("id" in body && body.id) {
    const { data, error } = await db
      .from("memories")
      .select("id,content,created_at")
      .eq("user_id", user.userId)
      .eq("id", body.id)
      .maybeSingle();
    if (error) return fail();
    if (
      !data ||
      !(data.content.startsWith(MAX_WORKSPACE_PREFIX) || data.content.startsWith(MAX_RULE_PREFIX))
    )
      return Response.json({ error: "Workspace item not found." }, { status: 404 });
    prior = decodeWorkspace(data);
    if (body.op === "save" && body.record.kind === "employee" && prior?.kind === "employee" && body.record.employeeId !== prior.employeeId)
      return Response.json({ error: "An employee setup cannot change its employee." }, { status: 400 });
    if (
      (body.op === "save" && prior?.kind !== body.record.kind) ||
      (body.op === "rule" && !data.content.startsWith(MAX_RULE_PREFIX))
    )
      return Response.json({ error: "This item has a different type." }, { status: 400 });
  }
  if (body.op === "delete") {
    if (prior?.kind === "link")
      return Response.json(
        { error: "Remove the task from its conversation instead." },
        { status: 400 },
      );
    if (prior?.kind === "invite" || prior?.kind === "referral")
      return Response.json({ error: "Invitation codes cannot be removed." }, { status: 400 });
    if (prior?.kind === "conversation" || prior?.kind === "goal") {
      // Delete related metadata in pages, never the user's tasks/files.
      for (let batch = 0; batch < 20; batch++) {
        const { data, error } = await db
          .from("memories")
          .select("id,content,created_at")
          .eq("user_id", user.userId)
          .like("content", `${MAX_WORKSPACE_PREFIX}%`)
          .like("content", `%${body.id}%`)
          .limit(50);
        if (error) return fail();
        const links = (data ?? [])
          .map(decodeWorkspace)
          .filter(
            (r) => r?.kind === "link" && (r.conversationId === body.id || r.goalId === body.id),
          );
        if (!links.length) break;
        if (batch === 19)
          return Response.json(
            {
              error:
                "This conversation has a large history. Retry to finish removing its remaining links.",
            },
            { status: 409 },
          );
        const updates = links.flatMap((link) =>
          link?.kind === "link"
            ? [
                {
                  id: link.id,
                  user_id: user.userId,
                  created_at: link.created_at,
                  content: encodeWorkspace({
                    kind: "link",
                    taskId: link.taskId,
                    conversationId: link.conversationId === body.id ? null : link.conversationId,
                    goalId: link.goalId === body.id ? null : link.goalId,
                  }),
                },
              ]
            : [],
        );
        const { error: rewriteError } = await db
          .from("memories")
          .upsert(updates, { onConflict: "id" });
        if (rewriteError) return fail();
      }
    }
    const { error } = await db
      .from("memories")
      .delete()
      .eq("user_id", user.userId)
      .eq("id", body.id);
    return error ? fail() : Response.json({ ok: true });
  }
  if (body.op === "save") {
    const message = reminderSaveError(body.record, prior, Date.now());
    if (message) return Response.json({ error: message }, { status: 400 });
  }
  const content = body.op === "rule" ? MAX_RULE_PREFIX + body.text : encodeWorkspace(body.record);
  const write =
    "id" in body && body.id
      ? db.from("memories").update({ content }).eq("user_id", user.userId).eq("id", body.id)
      : db.from("memories").insert({ user_id: user.userId, content });
  const { data, error } = await write.select("id,content,created_at").single();
  return error || !data
    ? fail()
    : Response.json({
        record: decodeWorkspace(data),
        rule: data.content.startsWith(MAX_RULE_PREFIX)
          ? {
              id: data.id,
              text: data.content.slice(MAX_RULE_PREFIX.length),
              created_at: data.created_at,
            }
          : null,
      });
}
