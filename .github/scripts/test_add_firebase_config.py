"""The Firebase config is used only when it names this app id."""
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location("add_firebase", Path(__file__).with_name("add-firebase-config.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

good = json.dumps({"client": [{"client_info": {"android_client_info": {"package_name": "com.neuron.max"}}}]})
assert module.covers(good, "com.neuron.max")
assert not module.covers(good, "com.jarvis.voiceassistant")
assert not module.covers("", "com.neuron.max")
assert not module.covers("not json", "com.neuron.max")
assert not module.covers(json.dumps({"client": "x"}), "com.neuron.max")
print("PASS: Firebase config is matched to the app id")
