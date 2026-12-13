# Checklist de release

- [ ] `npm ci` limpio.
- [ ] `npm run lint` sin errores.
- [ ] `npm test` verde.
- [ ] `npm run build` genera `dist/`.
- [ ] `npm run verify:dist` verde.
- [ ] Smoke E2E verde (`npm run test:e2e`).
- [ ] `dist/` no contiene `src/`, tests, docs ni source maps.
- [ ] Preview de Vercel verificada en escritorio y móvil.
- [ ] Cabeceras de caché y CSP correctas.
- [ ] Fallback WebGL probado.
- [ ] Persistencia probada con storage limpio, lleno y bloqueado.
- [ ] `CHANGELOG.md` actualizado.
- [ ] Tag `vX.Y.Z` creado.
- [ ] Rollback definido (deployment anterior en Vercel).
