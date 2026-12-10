#!/usr/bin/env python3
"""Correo del resumen semanal: «Ganado esta semana» sin lo marcado «Ya no la voy a cobrar» (misma regla que valOf de la app). Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "resumen_semanal.mjs")]).returncode)
