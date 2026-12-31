"""Cobros de Polar y suscripciones de Meta con Firestore y Graph simulados."""
from pathlib import Path
import subprocess
import sys

sys.exit(subprocess.run(["node", str(Path(__file__).with_name("polar_meta.mjs"))]).returncode)
