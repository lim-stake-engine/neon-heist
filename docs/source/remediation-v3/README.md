# Neon Heist — комплект доработки 3.0

Аудит и конкретное ТЗ на исправление реализации `d1787c3026aad32a786b36bea8f5ccfdc800ffc6`. Первая реализация отвергнута; этот пакет не является исправленной игрой.

## Как передать Codex

1. Распаковать весь архив в проект, предпочтительно отдельным immutable source snapshot под `docs/source/remediation-v3/`. Не перезаписывать `docs/source/tz-v2.0/`.
2. Выбрать GPT‑5.6 Sol / medium в настройках среды, где открыт репозиторий.
3. Отправить текст поручения из [Neon_Heist_Codex_Remediation_Prompt.md](Neon_Heist_Codex_Remediation_Prompt.md), начиная после разделителя.

Передавать пакет целиком: [основное ТЗ](Neon_Heist_Remediation_TZ.md) ссылается на отдельные изображения, проверки и контракты. Исходное ТЗ2.0 уже находится в репозитории и сохраняет математические правила.

## Что внутри

- `references/` — обязательные A/B/C: сцена, правильные символы, открытые сейфы. Это эталоны, не готовые runtime-атласы.
- `evidence/` — отклонённые примеры и фактические результаты аудита.
- `contracts/visual-contract.json` — переносимая геометрия/семантика; агент интегрирует её в существующий конфигурационный слой.
- `contracts/acceptance.csv` — список проверок, изначально NOT_RUN; не является пройденным QA.
- `regression/audit-regressions.test.ts` — пять проверок, ожидающих отклонения противоречивых данных.
- `regression/probe_math_integrity.py` — три аналогичные проверки Python verifier.

## Запуск готовых регрессий

Из корня существующего репозитория скопировать TS-файл в `tests/audit-regressions.test.ts`, сохраняя relative imports. Например, если пакет распакован прямо в корне:

```bash
cp Neon_Heist_Remediation_v3/regression/audit-regressions.test.ts tests/audit-regressions.test.ts
pnpm exec vitest run tests/audit-regressions.test.ts
python3 Neon_Heist_Remediation_v3/regression/probe_math_integrity.py --repo .
```

На аудированном commit ожидается пять FAIL в TypeScript и три FAIL в Python. **Это выявленные дефекты продукта, а не неисправность тестов.** После корректного исправления ожидается PASS. Не инвертировать ожидания и не удалять проверки. При изменении публичных API можно адаптировать setup/imports, сохранив инварианты и положительные setup controls.

Исходный baseline до этих регрессий:26/26 unit-тестов PASS, check/build PASS. Полный100k math-набор не перепроверялся: девять файлов из handoff manifest отсутствуют в checkout. Повторный browser-run в среде аудита не выполнен из-за блокировки localhost; скриншоты в evidence — пользовательский и из репозитория. Текущие официальные web-страницы повторно недоступны; live/staging и физические устройства не проверены.

Никакие проверки этого пакета не отправляют ставки на платформу. Следующий агент должен проверять реальный App в своём доступном браузере и сохранять записи нового результата.
