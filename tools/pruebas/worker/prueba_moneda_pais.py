#!/usr/bin/env python3
"""Moneda de cada negocio en el worker: Guatemala ve quetzales en el resumen semanal y en el calendario; Costa Rica y los negocios sin país siguen en colones. Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "moneda_pais.mjs")]).returncode)
