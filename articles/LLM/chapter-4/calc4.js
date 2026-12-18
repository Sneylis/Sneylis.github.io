const el=(tag,o={})=>{
const node=document.createElement(tag);
node.className=o.cls||''; node.textContent=o.text||'';
node.createEl=(t,opt)=>node.appendChild(el(t,opt));
node.createDiv=opt=>node.createEl('div',opt);
node.createSpan=opt=>node.createEl('span',opt);
return node};
const box=el('section');document.currentScript.before(box);
const dv={container:box};
const root = dv.container.createDiv();

const defaults = {
    agents: 3,
    data: 30,
    summary: 1,
    overhead: 4,
    iterations: 5,
    ratio: 25
};

const state = { ...defaults };
const controls = {};

const style = root.createEl("style");

style.textContent = `
.delegation-sim {
    padding: 20px;
    border: 1px solid var(--background-modifier-border);
    border-radius: 12px;
    background: var(--background-primary);
}

.delegation-sim h2 {
    margin-top: 0;
    margin-bottom: 6px;
}

.ds-description {
    color: var(--text-muted);
    font-size: 0.85em;
    margin-bottom: 24px;
}

.ds-control {
    margin-bottom: 18px;
}

.ds-control-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
}

.ds-value {
    font-weight: bold;
    color: var(--text-accent);
    white-space: nowrap;
}

.ds-control input[type="range"] {
    width: 100%;
    cursor: pointer;
    accent-color: var(--interactive-accent);
}

.ds-hint {
    font-size: 0.78em;
    color: var(--text-muted);
    margin-top: 4px;
}

.ds-grid {
    display: grid;
    grid-template-columns: repeat(
        auto-fit, minmax(180px, 1fr)
    );
    gap: 12px;
    margin: 20px 0;
}

.ds-metric {
    background: var(--background-secondary);
    border-radius: 8px;
    padding: 14px;
}

.ds-metric-label {
    color: var(--text-muted);
    font-size: 0.8em;
    margin-bottom: 8px;
}

.ds-metric-value {
    font-size: 1.65em;
    font-weight: bold;
}

.ds-bar-track {
    height: 18px;
    background: var(--background-secondary);
    border-radius: 5px;
    overflow: hidden;
    margin: 8px 0 16px;
}

.ds-bar-fill {
    height: 100%;
    border-radius: 5px;
    transition: width 0.2s ease;
}

.ds-bar-label {
    display: flex;
    justify-content: space-between;
    font-size: 0.9em;
}

.ds-result {
    padding: 16px;
    margin: 20px 0;
    border: 1px solid var(--background-modifier-border);
    border-radius: 8px;
    text-align: center;
}

.ds-result-value {
    font-size: 2em;
    font-weight: bold;
    margin: 6px 0;
}

.ds-reset {
    width: 100%;
    padding: 10px;
    cursor: pointer;
    border-radius: 6px;
}

.ds-footer {
    color: var(--text-muted);
    font-size: 0.78em;
    line-height: 1.5;
    margin-top: 18px;
}
`;

const app = root.createDiv({
    cls: "delegation-sim"
});

app.createEl("h2", {
    text: "Симулятор делегирования"
});

app.createDiv({
    cls: "ds-description",
    text: "Упрощённая модель повторной обработки входных токенов"
});

// ========================================
// Создание ползунков
// ========================================

function slider(key, label, min, max, step, unit, hint) {
    const wrapper = app.createDiv({
        cls: "ds-control"
    });

    const header = wrapper.createDiv({
        cls: "ds-control-header"
    });

    header.createSpan({ text: label });

    const value = header.createSpan({
        cls: "ds-value",
        text: state[key] + unit
    });

    const input = wrapper.createEl("input");

    input.type = "range";
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = state[key];

    wrapper.createDiv({
        cls: "ds-hint",
        text: hint
    });

    controls[key] = { input, value, unit };

    input.addEventListener("input", () => {
        state[key] = Number(input.value);
        value.textContent = state[key] + unit;
        update();
    });
}

slider(
    "agents",
    "Количество субагентов",
    1, 10, 1, "",
    "Количество независимых подзадач."
);

slider(
    "data",
    "Данные на одну подзадачу",
    5, 60, 5, "K",
    "Исходный код, документация и результаты инструментов."
);

slider(
    "summary",
    "Размер возвращаемого результата",
    1, 20, 1, "K",
    "Объём информации, возвращаемой одним субагентом."
);

slider(
    "overhead",
    "Постоянные инструкции на агента",
    1, 20, 1, "K",
    "System Prompt, SOUL.md, описание Tools и Skills."
);

slider(
    "iterations",
    "Количество итераций обработки",
    1, 20, 1, "",
    "Число повторных обращений к LLM."
);

slider(
    "ratio",
    "Цена модели субагента относительно Main",
    5, 200, 5, "%",
    "25% означает, что входные токены субагента в 4 раза дешевле."
);

app.createEl("hr");

// ========================================
// Метрики
// ========================================

const grid = app.createDiv({
    cls: "ds-grid"
});

function metric(label) {
    const card = grid.createDiv({
        cls: "ds-metric"
    });

    card.createDiv({
        cls: "ds-metric-label",
        text: label
    });

    return card.createDiv({
        cls: "ds-metric-value",
        text: "0"
    });
}

const singleContext = metric(
    "Контекст одного агента"
);

const mainContext = metric(
    "Контекст Main при делегировании"
);

const childContext = metric(
    "Контекст одного субагента"
);

const singleTokens = metric(
    "Всего входных токенов без делегирования"
);

const multiTokens = metric(
    "Всего входных токенов с делегированием"
);

const contextSaving = metric(
    "Разгрузка контекста Main"
);

app.createEl("hr");

app.createEl("h3", {
    text: "Относительная стоимость"
});

// ========================================
// Полосы сравнения
// ========================================

function bar(label, color) {
    const header = app.createDiv({
        cls: "ds-bar-label"
    });

    header.createSpan({ text: label });

    const value = header.createSpan({
        text: "0%"
    });

    const track = app.createDiv({
        cls: "ds-bar-track"
    });

    const fill = track.createDiv({
        cls: "ds-bar-fill"
    });

    fill.style.background = color;

    return { value, fill };
}

const singleBar = bar(
    "Один агент",
    "#64748b"
);

const multiBar = bar(
    "С делегированием",
    "#6488bc"
);

// ========================================
// Итоговая стоимость
// ========================================

const result = app.createDiv({
    cls: "ds-result"
});

const resultLabel = result.createDiv({
    text: "Условная экономия"
});

const resultValue = result.createDiv({
    cls: "ds-result-value"
});

const resultHint = result.createDiv({
    cls: "ds-hint"
});

// ========================================
// Формулы и пересчёт
// ========================================

function formatK(value) {
    return value.toLocaleString("ru-RU", {
        maximumFractionDigits: 1
    }) + "K";
}

function update() {
    const {
        agents: n,
        data: d,
        summary: s,
        overhead: o,
        iterations: i,
        ratio: r
    } = state;

    // Размеры рабочих контекстов
    const ctxSingle = o + n * d;
    const ctxMain = o + n * s;
    const ctxChild = o + d;

    // Один агент обрабатывает весь контекст
    const tokensSingle = i * ctxSingle;

    // Каждый субагент обрабатывает свою часть
    const tokensChildren = n * i * ctxChild;

    // Main: первоначальное делегирование
    // и последующий сбор результатов
    const tokensParent = 2 * o + n * s;

    const tokensMulti =
        tokensChildren + tokensParent;

    // Условная стоимость:
    // цена токенов Main принимается за 1
    const costSingle = tokensSingle;

    const costMulti =
        tokensChildren * (r / 100)
        + tokensParent;

    const relativeCost =
        costMulti / costSingle * 100;

    const savings = 100 - relativeCost;

    const contextReduction =
        (1 - ctxMain / ctxSingle) * 100;

    // Обновление метрик
    singleContext.textContent = formatK(ctxSingle);
    mainContext.textContent = formatK(ctxMain);
    childContext.textContent = formatK(ctxChild);

    singleTokens.textContent = formatK(tokensSingle);
    multiTokens.textContent = formatK(tokensMulti);

    contextSaving.textContent =
        contextReduction.toFixed(1) + "%";

    contextSaving.style.color =
        contextReduction >= 0
            ? "var(--text-success, #22c55e)"
            : "var(--text-error, #ef4444)";

    // Масштабируем полосы относительно
    // максимальной стоимости
    const maxCost = Math.max(
        costSingle,
        costMulti
    );

    singleBar.fill.style.width =
        costSingle / maxCost * 100 + "%";

    multiBar.fill.style.width =
        costMulti / maxCost * 100 + "%";

    singleBar.value.textContent = "100%";

    multiBar.value.textContent =
        relativeCost.toFixed(1) + "%";

    multiBar.fill.style.background =
        savings >= 0 ? "#22c55e" : "#ef4444";

    // Итоговая экономия или переплата
    resultLabel.textContent =
        savings >= 0
            ? "Условная экономия"
            : "Условная переплата";

    resultValue.textContent =
        Math.abs(savings).toFixed(1) + "%";

    resultValue.style.color =
        savings >= 0
            ? "var(--text-success, #22c55e)"
            : "var(--text-error, #ef4444)";

    const tokenDifference =
        (tokensMulti / tokensSingle - 1) * 100;

    resultHint.textContent =
        tokenDifference > 0
            ? "Суммарный расход входных токенов вырос на "
                + tokenDifference.toFixed(1) + "%."
            : "Суммарный расход входных токенов снизился на "
                + Math.abs(tokenDifference).toFixed(1) + "%.";
}

// ========================================
// Сброс параметров
// ========================================

const reset = app.createEl("button", {
    cls: "ds-reset",
    text: "Сбросить параметры"
});

reset.addEventListener("click", () => {
    Object.assign(state, defaults);

    for (const [key, control] of Object.entries(controls)) {
        control.input.value = state[key];

        control.value.textContent =
            state[key] + control.unit;
    }

    update();
});

// ========================================
// Ограничения модели
// ========================================

app.createDiv({
    cls: "ds-footer",
    text:
        "Важно: это математическая симуляция, а не реальные " +
        "замеры Hermes. Предполагается повторная обработка " +
        "фиксированного объёма данных и два обращения Main " +
        "при делегировании. Учитываются только входные токены. " +
        "Prompt Caching, выходные токены, дополнительные вызовы " +
        "инструментов, повторные попытки, передача исходных данных " +
        "через промпт Main и различия в качестве моделей " +
        "не учитываются. K = 1000 токенов."
});

update();
