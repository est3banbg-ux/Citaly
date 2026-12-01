#!/usr/bin/env python3
"""Asistente con IA (Worker, POST /ia con mode "chat") y los modos de antes. Corre el worker.js real en Node con internet falso."""
import os, subprocess, sys
aqui = os.path.dirname(os.path.abspath(__file__))
sys.exit(subprocess.run(["node", os.path.join(aqui, "asistente_chat.mjs")]).returncode)
