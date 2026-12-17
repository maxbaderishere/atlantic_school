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
  signIn: string;
  signUp: string;
  heroTitle: string;
  heroText: string;
  pictureLabel: string;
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
  disclaimer: string;
}

export const LANDING_TEXT: Readonly<Record<Locale, LandingText>> = {
  ru: {
    documentTitle: "Atlantic School — программирование в Minecraft для детей",
    signIn: "Войти",
    signUp: "Записаться на пробный урок",
    heroTitle: "Ребёнок пишет программу, и в Minecraft вырастает дом",
    heroText:
      "Учим программировать детей 7–10 лет. Ребёнок собирает код из блоков в браузере и сразу видит результат на нашем сервере Minecraft.",
    pictureLabel: "Программа из пяти блоков строит дом: пол, стены, крыша, вход, окна",
    programStart: "когда нажали «Старт»",
    programSteps: { floor: "пол", walls: "стены", roof: "крыша", door: "вход", windows: "окна" },
    lessonTitle: "Урок длится 45 минут",
    lessonText: "На каждом уроке одна новая идея. Самая длинная часть — когда ребёнок программирует сам.",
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
    disclaimer:
      "Atlantic School не является официальным продуктом Minecraft, не одобрена компаниями Mojang и Microsoft и не связана с ними.",
  },
  "pt-br": {
    documentTitle: "Atlantic School — programação no Minecraft para crianças",
    signIn: "Entrar",
    signUp: "Agendar aula experimental",
    heroTitle: "A criança programa, e uma casa surge no Minecraft",
    heroText:
      "Ensinamos programação para crianças de 7 a 10 anos. A criança monta o código com blocos no navegador e vê o resultado na hora, no nosso servidor de Minecraft.",
    pictureLabel: "Um programa de cinco blocos constrói uma casa: piso, paredes, telhado, entrada, janelas",
    programStart: "quando clicar em «Executar»",
    programSteps: {
      floor: "piso",
      walls: "paredes",
      roof: "telhado",
      door: "entrada",
      windows: "janelas",
    },
    lessonTitle: "A aula dura 45 minutos",
    lessonText: "Uma ideia nova por aula. A parte mais longa é quando a criança programa sozinha.",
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
    disclaimer:
      "A Atlantic School não é um produto oficial do Minecraft, não é aprovada pela Mojang nem pela Microsoft e não tem vínculo com elas.",
  },
};
