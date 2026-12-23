// Texts of the landing page, for parents. Apart from ui-text.ts (the app's texts, for students), so
// the page can move to its own site as one folder.
import type { Locale } from "../../core/shared/locale.ts";
import type { StepId } from "./house-program.ts";

interface Titled {
  title: string;
  text: string;
}

export interface LandingText {
  documentTitle: string;
  description: string;
  signIn: string;
  menu: string;
  signUp: string;
  nav: Record<"lesson" | "course" | "python" | "needs", string>;
  audience: string;
  subject: string;
  preposition: string;
  heroText: string;
  overview: string;
  facts: Record<"level" | "length" | "duration" | "project", Titled>;
  pictureLabel: string;
  /** The button that runs the picture's program, named as in the editors. */
  start: string;
  programStart: string;
  programSteps: Record<StepId, string>;
  lessonTitle: string;
  lessonText: string;
  /** "{from}" and "{to}" are minutes. */
  minutes: string;
  /** In the order of LESSON_MINUTES. */
  lessonParts: readonly Titled[];
  courseTitle: string;
  courseText: string;
  /** Four lessons each, in the order of the course. */
  courseParts: readonly Titled[];
  pythonTitle: string;
  pythonText: string;
  pythonPicture: string;
  needTitle: string;
  needs: readonly Titled[];
  closingTitle: string;
  closingText: string;
  trialTitle: string;
  trialText: string;
  trialChat: string;
  /** Above the school's WhatsApp number. */
  trialNumber: string;
  /** What the parent sends to the school. */
  trialMessage: string;
  disclaimer: string;
}

export const LANDING_TEXT: Readonly<Record<Locale, LandingText>> = {
  ru: {
    documentTitle: "Atlantic School — программирование в Minecraft для детей",
    description:
      "Уроки программирования для детей 7–10 лет. Ребёнок собирает код из блоков в браузере и сразу видит результат в Minecraft.",
    signIn: "Войти",
    menu: "Меню",
    signUp: "Записаться на пробный урок",
    nav: {
      lesson: "Как проходит урок",
      course: "Программа курса",
      python: "Блоки и Python",
      needs: "Что понадобится",
    },
    audience: "Онлайн-курс для детей 7–10 лет",
    subject: "Программирование",
    preposition: "в",
    heroText:
      "Ребёнок собирает код из блоков в браузере и сразу видит, как в игре вырастают дома, мосты и целый город.",
    overview: "Коротко о курсе",
    facts: {
      level: { title: "С нуля", text: "Опыт не нужен" },
      length: { title: "24 урока", text: "В программе курса" },
      duration: { title: "45 минут", text: "Длится один урок" },
      project: { title: "Свой город", text: "Итоговый проект" },
    },
    pictureLabel: "Программа из пяти блоков строит дом: пол, стены, крыша, вход, окна",
    start: "Старт",
    programStart: "когда нажали «Старт»",
    programSteps: { floor: "пол", walls: "стены", roof: "крыша", door: "вход", windows: "окна" },
    lessonTitle: "Как проходят 45 минут урока",
    lessonText:
      "На каждом уроке разбираем одну идею. Например, как построить дом на сервере школы с помощью пяти команд.",
    minutes: "{from}–{to} мин",
    lessonParts: [
      { title: "Угадываем", text: "Смотрим на готовый результат и предполагаем, что сделает программа." },
      { title: "Вспоминаем", text: "Берём знакомую команду и меняем в ней одну деталь." },
      { title: "Разбираем новое", text: "Вместе собираем один новый приём." },
      { title: "Делаем сами", text: "Ребёнок решает задачу и придумывает к ней своё правило." },
      { title: "Ищем ошибку", text: "Находим, почему программа работает не так, и исправляем." },
      { title: "Показываем", text: "Ребёнок показывает постройку и объясняет, как она устроена." },
    ],
    courseTitle: "За 24 урока ребёнок построит свой город",
    courseText: "В конце курса он пригласит туда друга и проведёт его через собственную игру.",
    courseParts: [
      { title: "Строители города", text: "Первые команды и координаты" },
      { title: "Город оживает", text: "Паузы и повторы: свет и музыка" },
      { title: "Дороги и счётчики", text: "Переменные: одно число меняет всю постройку" },
      { title: "Город с секретом", text: "Условия: программа сама принимает решения" },
      { title: "Жители и маршруты", text: "Персонажи и собственные блоки" },
      { title: "Игра для гостя", text: "Большой проект и его показ" },
    ],
    pythonTitle: "Из блоков получается настоящий код",
    pythonText:
      "Эти две программы ставят одну и ту же аллею фонарей. Когда блоков станет мало, ребёнок сможет писать те же команды на Python в нашем редакторе.",
    pythonPicture: "Программа из блоков: четыре раза поставить бревно, а на него светокамень",
    needTitle: "Что понадобится дома",
    needs: [
      { title: "Компьютер", text: "С мышью и свежим браузером. Телефон и планшет не подойдут." },
      { title: "Minecraft: Java Edition", text: "Версия 1.21.4. В ней ребёнок заходит на сервер школы." },
      { title: "Опыт не нужен", text: "Начинаем с первой команды. Каждый ученик строит на своём участке." },
    ],
    closingTitle: "Начните с пробного урока",
    closingText: "Ребёнок соберёт первую программу и увидит её в Minecraft.",
    trialTitle: "Запись на пробный урок",
    trialText:
      "Напишите нам в WhatsApp: ответим на вопросы и вместе подберём удобное время. Сообщение уже готово, останется его отправить.",
    trialChat: "Написать в WhatsApp",
    trialNumber: "Или напишите сами на этот номер:",
    trialMessage: "Здравствуйте! Хочу записать ребёнка на пробный урок в Atlantic School.",
    disclaimer:
      "Atlantic School не является официальным продуктом Minecraft, не одобрена компаниями Mojang и Microsoft и не связана с ними.",
  },
  "pt-br": {
    documentTitle: "Atlantic School — programação no Minecraft para crianças",
    description:
      "Aulas de programação para crianças de 7 a 10 anos. A criança monta o código com blocos no navegador e vê o resultado na hora no Minecraft.",
    signIn: "Entrar",
    menu: "Menu",
    signUp: "Agendar aula experimental",
    nav: {
      lesson: "Como é a aula",
      course: "Programa do curso",
      python: "Blocos e Python",
      needs: "O que é preciso",
    },
    audience: "Curso online dos 7 aos 10 anos",
    subject: "Programação",
    preposition: "no",
    heroText:
      "A criança monta o código com blocos no navegador e vê casas, pontes e uma cidade inteira surgirem no jogo.",
    overview: "Sobre o curso",
    facts: {
      level: { title: "Do zero", text: "Para iniciantes" },
      length: { title: "24 aulas", text: "Ao longo do curso" },
      duration: { title: "45 minutos", text: "Por aula" },
      project: { title: "Cidade própria", text: "Projeto final" },
    },
    pictureLabel: "Um programa de cinco blocos constrói uma casa: piso, paredes, telhado, entrada, janelas",
    start: "Executar",
    programStart: "quando clicar em «Executar»",
    programSteps: {
      floor: "piso",
      walls: "paredes",
      roof: "telhado",
      door: "entrada",
      windows: "janelas",
    },
    lessonTitle: "Como são os 45 minutos de aula",
    lessonText:
      "Exploramos uma ideia por aula. Por exemplo, como construir uma casa no servidor da escola com cinco comandos.",
    minutes: "{from}–{to} min",
    lessonParts: [
      { title: "Adivinhar", text: "Vemos o resultado pronto e imaginamos o que o programa vai fazer." },
      { title: "Relembrar", text: "Pegamos um comando conhecido e mudamos um detalhe." },
      { title: "Descobrir", text: "Montamos juntos uma técnica nova." },
      { title: "Criar", text: "A criança resolve um desafio e inventa uma regra própria." },
      {
        title: "Achar o erro",
        text: "Descobrimos por que o programa não funciona como queríamos e corrigimos.",
      },
      { title: "Mostrar", text: "A criança apresenta a construção e explica como ela funciona." },
    ],
    courseTitle: "Em 24 aulas, a criança constrói a própria cidade",
    courseText: "No fim do curso, ela convida um amigo e o guia por um jogo que ela mesma criou.",
    courseParts: [
      { title: "Construtores da cidade", text: "Primeiros comandos e coordenadas" },
      { title: "A cidade ganha vida", text: "Pausas e repetições: luz e música" },
      { title: "Estradas e contadores", text: "Variáveis: um número muda toda a construção" },
      { title: "A cidade com segredo", text: "Condições: o programa toma decisões" },
      { title: "Moradores e rotas", text: "Personagens e blocos próprios" },
      { title: "Um jogo para o convidado", text: "O grande projeto e a apresentação" },
    ],
    pythonTitle: "Os blocos viram código de verdade",
    pythonText:
      "Estes dois programas montam a mesma alameda de lanternas. Quando os blocos ficarem pequenos, a criança poderá escrever os mesmos comandos em Python no nosso editor.",
    pythonPicture: "Programa de blocos: quatro vezes, colocar um tronco e uma pedra luminosa em cima",
    needTitle: "O que é preciso ter em casa",
    needs: [
      { title: "Computador", text: "Com mouse e navegador atualizado. Celular e tablet não servem." },
      {
        title: "Minecraft: Java Edition",
        text: "Versão 1.21.4. É por ela que a criança entra no servidor da escola.",
      },
      {
        title: "Nenhuma experiência",
        text: "Começamos pelo primeiro comando. Cada aluno constrói no próprio terreno.",
      },
    ],
    closingTitle: "Comece por uma aula experimental",
    closingText: "A criança monta o primeiro programa e vê o resultado no Minecraft.",
    trialTitle: "Aula experimental",
    trialText:
      "Escreva para nós no WhatsApp: tiramos suas dúvidas e combinamos o melhor horário. A mensagem já está pronta, é só enviar.",
    trialChat: "Escrever no WhatsApp",
    trialNumber: "Ou escreva para este número:",
    trialMessage: "Olá! Quero agendar uma aula experimental na Atlantic School para uma criança.",
    disclaimer:
      "A Atlantic School não é um produto oficial do Minecraft, não é aprovada pela Mojang nem pela Microsoft e não tem vínculo com elas.",
  },
};
