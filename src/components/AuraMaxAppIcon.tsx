import { MAX_APP_LOGOS } from "@/lib/maxAppLogos";
import {
  BookOpen, Bot, Boxes, Bug, CalendarDays, CircleHelp, Cloud, Code2,
  ContactRound, Database, FileSpreadsheet, Folder, Github, Layers,
  Mail, MessageCircle, Search, ShoppingBag, Utensils,
  Bed, Bell, Bike, Briefcase, Calculator, CalendarClock, Car, ChefHat, ClipboardList, Compass,
  CreditCard, FileText, FlaskConical, Headphones, HeartPulse, Home, Hotel, Link2, ListTodo,
  Megaphone, Moon, Music, NotebookPen, Package, Plane, Presentation, Receipt, Scale, Send,
  ShoppingBasket, ShoppingCart, Store, Ticket, Truck, Users, Video, Wallet,
  type LucideIcon,
} from "lucide-react";

const serviceIcons: Record<string, LucideIcon> = {
  github: Github, "google-contacts": ContactRound, intercom: MessageCircle,
  "intercom-eu": MessageCircle, sentry: Bug, deepwiki: BookOpen,
  huggingface: Bot, context7: Code2, exa: Search, mslearn: BookOpen,
  buffer: Layers, airtable: Database, box: Boxes, atlassian: Cloud,
  swiggy: ShoppingBag, zomato: Utensils,
};

/** Apps without a drawn logo: a white symbol on the app's own colour instead of a bare letter. */
const tileIcons: Record<string, LucideIcon> = {
  "google-docs": FileText, "outlook-mail": Mail, "google-slides": Presentation,
  "google-forms": ClipboardList, "google-tasks": ListTodo, calendly: CalendarClock,
  granola: NotebookPen, messenger: MessageCircle, "instagram-messages": Send, spotify: Music,
  agoda: Hotel, radisson: Bed, "car-rental-brain": Car, thetravelclub: Compass, staythere: Home,
  expedia: Plane, duffel: Plane, opentable: Utensils, deglaze: ChefHat, doordash: Truck,
  grubhub: Utensils, "eight-sleep": Moon, withings: Scale, "function-health": FlaskConical,
  peloton: Bike, "meta-business": Briefcase, dropbox: Package, zoom: Video, shopify: Store,
  quickbooks: Calculator, xero: Receipt, hubspot: Users, klaviyo: Megaphone, zendesk: Headphones,
  paypal: Wallet, link: Link2, "shop-pay": CreditCard, walmart: ShoppingCart,
  instacart: ShoppingBasket, ticketmaster: Ticket, "uber-parcel": Package,
  "device-calendar": CalendarDays, "device-contacts": ContactRound, "device-reminders": Bell,
  "device-health": HeartPulse, "device-home": Home,
};

/** The app's own mark from public/max-apps on a white tile. Apps without one get a symbol or letter tile in their colour. */
export function AuraMaxAppIcon({ id, name, color }: { id: string; name: string; color?: string }) {
  const logo = MAX_APP_LOGOS[id];
  if (logo)
    return (
      <span aria-hidden="true" className="mx-app-mark mx-app-logo" title={name}>
        <img src={`/max-apps/${id}.${logo}`} alt="" width={30} height={30} loading="lazy" decoding="async" draggable={false} />
      </span>
    );
  const Tile = tileIcons[id] ?? serviceIcons[id];
  if (Tile)
    return (
      <span aria-hidden="true" className="mx-app-mark mx-app-letter" title={name} style={{ background: color ?? "#3b78d8" }}>
        <Tile size={22} strokeWidth={2} />
      </span>
    );
  if (color)
    return (
      <span aria-hidden="true" className="mx-app-mark mx-app-letter" title={name} style={{ background: color }}>
        {name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase()}
      </span>
    );
  return (
    <span aria-hidden="true" className="mx-app-mark" title={name}>
      <CircleHelp size={27} strokeWidth={1.7} />
    </span>
  );
}
