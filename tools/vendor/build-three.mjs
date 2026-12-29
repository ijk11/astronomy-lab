import { build } from 'esbuild';
await build({ entryPoints:['three-entry.js'], bundle:true, minify:true, format:'iife', globalName:'THREE',
  target:'es2020', legalComments:'none', outfile:process.argv[2],
  banner:{js:'/* three.js r188 — MIT License — Copyright 2010-2026 three.js authors — https://threejs.org */'} });
