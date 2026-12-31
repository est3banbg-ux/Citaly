"""Mi cita, con el Worker real, sin llaves ni red. Todo en memoria."""
from pathlib import Path
import subprocess
import sys

sys.exit(subprocess.run(["node", str(Path(__file__).with_name("mi_cita.mjs"))]).returncode)
