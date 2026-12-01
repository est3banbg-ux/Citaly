#!/usr/bin/env python3
"""Pago de Polar (Worker): escribe subs y el estado público est/ en una sola escritura atómica. Corre el worker.js real en Node."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "polar_estado.mjs")]).returncode)
