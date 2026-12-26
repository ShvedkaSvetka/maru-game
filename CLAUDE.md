# Маруся і Цімка

- Код па фічах: логіка, адмалёўка, даныя і тэсты фічы ляжаць разам у `src/features/<фіча>/`, вонкі толькі праз `index.ts`. Агульнае — у `src/shared/`, яно не імпартуе з `features`. Зборка — у `src/app/`.
- Новая фіча = змена OpenSpec (`openspec/changes/<фіча>/`) + старонка `docs/features/<фіча>.md`. Назвы супадаюць.
- Перад завяршэннем: `npm run lint`, `npm run build`, `npm test`, `openspec validate --all --strict`. Выклікі OpenSpec — з `OPENSPEC_TELEMETRY=0`.
- Тэксты гульні, дакументы і каментарыі — па-беларуску.
- Рэферэнсы катоў, кватэры і стылю: `docs/art/references.md`.
