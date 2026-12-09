#!/usr/bin/env python3
"""POST /wa/admin: resumen de los WhatsApp automáticos para el admin (Plata → WhatsApp). Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "wa_admin.mjs")]).returncode)
