const el=(tag,o={})=>{
const node=document.createElement(tag);
node.className=o.cls||''; node.textContent=o.text||'';
node.createEl=(t,opt)=>node.appendChild(el(t,opt));
node.createDiv=opt=>node.createEl('div',opt);
node.createSpan=opt=>node.createEl('span',opt);
return node};
const box=el('section');document.currentScript.before(box);
const dv={container:box};
const limit = 128;

const segments = [
    { name: "System Prompt", value: 4, color: "#64748b" },
    { name: "Skills", value: 8, color: "#8b5cf6" },
    { name: "MCP Tools", value: 12, color: "#0d9488" },
    { name: "История сообщений", value: 0, color: "#3b82f6", slider: true },
    { name: "Исходный код", value: 0, color: "#d97706", slider: true },
    { name: "Результаты инструментов", value: 0, color: "#db2777", slider: true },
    { name: "Резерв под генерацию (не занят)", value: 8, color: "#94a3b8" }
];

const root = dv.container.createDiv();

root.style.cssText = `
    padding: 20px;
    border: 1px solid var(--background-modifier-border);
    border-radius: 12px;
`;

root.createEl("h4", {
    text: "Бюджет контекстного окна AppSec-агента"
});

const counter = root.createDiv();
const bar = root.createDiv();

bar.style.cssText = `
    display: flex;
    height: 24px;
    overflow: hidden;
    border-radius: 6px;
    background: var(--background-modifier-border);
    margin: 15px 0;
`;

const legend = root.createDiv();
const controls = root.createDiv();
const status = root.createDiv();

function render() {
    const total = segments.reduce((sum, s) => sum + s.value, 0);
    const percent = Math.round(total / limit * 100);

    counter.innerHTML = `
        <strong style="font-size: 32px">${total}K</strong>
        / ${limit}K токенов
        <span style="float:right">${percent}%</span>
    `;

    bar.replaceChildren();
    legend.replaceChildren();

    for (const s of segments) {
        const part = bar.createDiv();

        part.style.cssText = `
            width: ${s.value / Math.max(limit, total) * 100}%;
            background: ${s.color};
        `;

        part.title = `${s.name}: ${s.value}K`;

        const row = legend.createDiv();
        row.style.cssText = `
            display: flex;
            justify-content: space-between;
            margin: 5px 0;
        `;

        row.innerHTML = `
            <span>
                <span style="color:${s.color}">■</span>
                ${s.name}
            </span>
            <strong>${s.value}K</strong>
        `;
    }

    status.style.color = total > limit
        ? "#ef4444"
        : "var(--text-muted)";

    status.textContent = total > limit
        ? `Превышение бюджета: +${total - limit}K токенов`
        : `Свободно: ${limit - total}K токенов`;
}

for (const s of segments.filter(s => s.slider)) {
    const label = controls.createDiv({
        text: s.name
    });

    label.style.marginTop = "15px";

    const input = controls.createEl("input");
    input.type = "range";
    input.min = "0";
    input.max = "100";
    input.step = "1";
    input.value = s.value;
    input.style.width = "100%";

    input.addEventListener("input", () => {
        s.value = Number(input.value);
        render();
    });
}

render();
