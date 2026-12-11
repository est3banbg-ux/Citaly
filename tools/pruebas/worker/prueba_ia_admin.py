#!/usr/bin/env python3
"""POST /ia/admin: gasto del asistente con IA para el admin (Plata → Asistente IA). Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "ia_admin.mjs")]).returncode)
