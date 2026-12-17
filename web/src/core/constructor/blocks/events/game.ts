import { defineBlock, plug, shadowMaterial, shadowNumber, shadowText } from "../../define.ts";
import type { BlocklyJson, BlockDescriptor } from "../../define.ts";

const runtime = "atlantic_school._scripts";
const coordinates = { X: shadowNumber(0), Y: shadowNumber(-1), Z: shadowNumber(0) };
const material = { BLOCK: shadowMaterial("stone") };
const seconds = { SECONDS: shadowNumber(1) };
const labels: Record<string, [string, string]> = {
  X: ["координата x", "coordenada x"],
  Y: ["высота y", "altura y"],
  Z: ["координата z", "coordenada z"],
  BLOCK: ["тип блока", "tipo de bloco"],
  SECONDS: ["интервал в секундах", "intervalo em segundos"],
};

function hat(kind: string, order: number, inputs: BlocklyJson, ru: string, pt: string) {
  const names = Object.keys(inputs);
  const type = "mc_when_" + kind;
  const timer = kind === "every";
  const action = kind.split("_")[0]!;
  const args = (index: number) => Object.fromEntries(names.map((name) => [name, labels[name]![index]!]));
  const exampleArgs = timer ? "1" : inputs.BLOCK ? '"stone"' : inputs.X ? "0, -1, 0" : "";
  const wait = (values: string) =>
    timer
      ? `${runtime}.every(${values})`
      : `${runtime}.wait_event("${action}"${values ? ", " + values : ""})`;
  return defineBlock({
    type,
    category: "events",
    order,
    entry: "repeat",
    definition: ({ locale }) => ({
      message0: locale === "ru" ? ru : pt,
      args0: names.map((name) => ({
        type: "input_value",
        name,
        check: name === "BLOCK" ? "String" : "Number",
      })),
      inputsInline: true,
      nextStatement: null,
      style: { hat: "cap" },
    }),
    toolbox: { inputs },
    generator: (block, g) => {
      g.addImport(runtime);
      const values = names.map((name) => (name === "BLOCK" ? g.text(block, name) : g.value(block, name)));
      return `yield from ${wait(values.join(", "))}\n`;
    },
    docs: {
      ru: {
        description: timer
          ? "Запускает сценарий через каждый заданный промежуток времени. Укажи больше нуля."
          : "Запускает сценарий каждый раз, когда ты выполняешь это действие на своём плоту.",
        args: args(0),
      },
      "pt-br": {
        description: timer
          ? "Repete o script a cada intervalo. Use um número maior que zero."
          : "Executa o script toda vez que você faz essa ação no seu terreno.",
        args: args(1),
      },
    },
    examples: [
      {
        workspace: {
          blocks: {
            languageVersion: 0,
            blocks: [
              { type, inputs, next: plug({ type: "mc_message", inputs: { TEXT: shadowText("ok") } }) },
            ],
          },
        },
        python: `while True:\n    yield from ${wait(exampleArgs)}\n    message("ok")\n    yield\n`,
      },
    ],
  });
}

function reporter(key: string, order: number, ru: string, pt: string): Readonly<BlockDescriptor> {
  const type = "mc_event_" + key;
  const expression = `${runtime}.event_value("${key}")`;
  return defineBlock({
    type,
    category: "events",
    order,
    definition: ({ locale }) => ({
      message0: locale === "ru" ? ru : pt,
      output: key === "block" ? "String" : "Number",
    }),
    generator: (_block, g) => {
      g.addImport(runtime);
      return [expression, g.Order.FUNCTION_CALL];
    },
    docs: {
      ru: { description: "Данные блока, который вызвал событие. При приседании берётся блок под ногами." },
      "pt-br": { description: "Dados do bloco que gerou o evento. Ao agachar, usa o bloco sob os pés." },
    },
    examples: [
      {
        workspace: {
          blocks: {
            languageVersion: 0,
            blocks: [
              { type: "mc_when_sneak", next: plug({ type: "mc_message", inputs: { TEXT: plug({ type }) } }) },
            ],
          },
        },
        python: `while True:\n    yield from ${runtime}.wait_event("sneak")\n    message(${expression})\n    yield\n`,
      },
    ],
  });
}

export default [
  hat(
    "break_at",
    40,
    coordinates,
    "когда я сломал блок в x %1 y %2 z %3",
    "quando eu quebrar o bloco em x %1 y %2 z %3",
  ),
  hat("break_block", 50, material, "когда я сломал %1", "quando eu quebrar %1"),
  hat(
    "place_at",
    60,
    coordinates,
    "когда я поставил блок в x %1 y %2 z %3",
    "quando eu colocar um bloco em x %1 y %2 z %3",
  ),
  hat("place_block", 70, material, "когда я поставил %1", "quando eu colocar %1"),
  hat(
    "click_at",
    80,
    coordinates,
    "когда я нажал правой кнопкой на блок в x %1 y %2 z %3",
    "quando eu clicar com o botão direito no bloco em x %1 y %2 z %3",
  ),
  hat("step_block", 90, material, "когда я встал на %1", "quando eu pisar em %1"),
  hat(
    "step_at",
    100,
    coordinates,
    "когда я наступил на блок в x %1 y %2 z %3",
    "quando eu pisar no bloco em x %1 y %2 z %3",
  ),
  hat("sneak", 110, {}, "когда я присел", "quando eu me agachar"),
  hat("every", 120, seconds, "каждые %1 сек.", "a cada %1 seg."),
  defineBlock({
    type: "mc_stop",
    category: "events",
    order: 130,
    definition: ({ locale }) => ({
      message0: locale === "ru" ? "остановить %1" : "parar %1",
      args0: [
        {
          type: "field_dropdown",
          name: "SCOPE",
          options:
            locale === "ru"
              ? [
                  ["этот сценарий", "THIS"],
                  ["все сценарии", "ALL"],
                ]
              : [
                  ["este script", "THIS"],
                  ["todos os scripts", "ALL"],
                ],
        },
      ],
      previousStatement: null,
    }),
    generator: (block, g) => {
      g.addImport(runtime);
      return `${runtime}.stop(${block.getFieldValue("SCOPE") === "ALL" ? "True" : "False"})\n`;
    },
    docs: {
      ru: { description: "Завершает выбранные сценарии до следующего запуска программы." },
      "pt-br": { description: "Encerra os scripts escolhidos até a próxima execução do programa." },
    },
    examples: [{ blocks: [{ type: "mc_stop" }], python: `${runtime}.stop(False)\nyield\n` }],
  }),
  reporter("x", 140, "x события", "x do evento"),
  reporter("y", 150, "y события", "y do evento"),
  reporter("z", 160, "z события", "z do evento"),
  reporter("block", 170, "тип блока события", "tipo de bloco do evento"),
];
