#!/usr/bin/env python3
"""Worker (5 dic 2026): POST /prueba/extra suma los 7 días más de prueba una sola vez, con todas sus revisiones. Corre el worker.js real en Node."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "prueba_extra.mjs")]).returncode)
