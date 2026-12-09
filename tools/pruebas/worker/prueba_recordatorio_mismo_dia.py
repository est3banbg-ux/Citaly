#!/usr/bin/env python3
"""Recordatorio por WhatsApp el mismo día (30, 60 o 120 min antes). Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "recordatorio_mismo_dia.mjs")]).returncode)
