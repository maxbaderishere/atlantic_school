package dev.codingschool.core.command;

import static dev.codingschool.api.Locales.pick;

import java.util.List;
import java.util.Locale;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.JoinConfiguration;
import net.kyori.adventure.text.event.ClickEvent;
import net.kyori.adventure.text.event.HoverEvent;
import net.kyori.adventure.text.format.NamedTextColor;
import net.kyori.adventure.text.format.TextDecoration;

/** The replies of {@code /plot}, in ru, pt-br or en. */
public final class PlotText {

    private PlotText() {
    }

    /** {@code /plot} without a subcommand: what it can do. */
    public static Component help(Locale locale) {
        List<String[]> lines = List.of(
                new String[] {"home", pick(locale, "на свой плот", "ir para o seu terreno", "go to your plot")},
                new String[] {"tp <ник>", pick(locale, "на плот игрока", "ir para o terreno de um jogador",
                        "go to a player's plot")},
                new String[] {"list", pick(locale, "куда можно сходить", "terrenos que dá para visitar",
                        "plots you may visit")},
                new String[] {"spawn", pick(locale, "на спавн", "ir para o spawn", "go to the spawn")},
                new String[] {"info", pick(locale, "чей плот под ногами", "de quem é o terreno aqui",
                        "whose plot this is")},
                new String[] {"open | close", pick(locale, "пускать гостей или нет", "abrir ou fechar para visitas",
                        "let visitors in or not")},
                new String[] {"union <ник>", pick(locale, "позвать строить вместе", "chamar para construir junto",
                        "invite to build together")},
                new String[] {"kick | leave <ник>", pick(locale, "убрать из союза или выйти",
                        "tirar da união ou sair", "remove from a union or leave one")});
        var text = Component.text().append(Component.text(pick(locale, "Плоты:", "Terrenos:", "Plots:"),
                NamedTextColor.GOLD));
        for (String[] line : lines) {
            text.append(Component.newline())
                    .append(Component.text("/plot " + line[0], NamedTextColor.AQUA)
                            .clickEvent(ClickEvent.suggestCommand("/plot " + line[0].split(" ")[0] + " ")))
                    .append(Component.text(" — " + line[1], NamedTextColor.GRAY));
        }
        return text.build();
    }

    /** The console ran a subcommand that needs a player. */
    public static Component playersOnly(Locale locale) {
        return error(pick(locale, "Эта команда только для игроков", "Este comando é só para jogadores",
                "Only players can do this"));
    }

    /** The player has no plot yet. */
    public static Component noPlot(Locale locale) {
        return error(pick(locale,
                "У тебя пока нет плота. Его получает игрок, чей ник есть на сайте школы, когда заходит на сервер",
                "Você ainda não tem terreno. Ele é dado quando entra no servidor um jogador cujo nick está no site da escola",
                "You have no plot yet. A player gets one on joining when their name is on the school's website"));
    }

    /** The named player has no plot. */
    public static Component playerHasNoPlot(String name, Locale locale) {
        return error(pick(locale, "У игрока " + name + " нет плота", "O jogador " + name + " não tem terreno",
                "Player " + name + " has no plot"));
    }

    /** No player with this name has been on the server. */
    public static Component unknownPlayer(String name, Locale locale) {
        return error(pick(locale, "Не знаю игрока " + name, "Não conheço o jogador " + name,
                "No player called " + name));
    }

    /** The named player is not online. */
    public static Component notOnline(String name, Locale locale) {
        return error(pick(locale, "Игрок " + name + " не в сети", "O jogador " + name + " não está online",
                "Player " + name + " is not online"));
    }

    /** The world of the plots is not loaded. */
    public static Component noWorld(Locale locale) {
        return error(pick(locale, "Мир плотов не загружен", "O mundo dos terrenos não está carregado",
                "The plots world is not loaded"));
    }

    /** After a teleport to one's own plot. */
    public static Component home(Locale locale) {
        return info(pick(locale, "Ты на своём плоту", "Você está no seu terreno", "You are on your plot"));
    }

    /** After a teleport to someone's plot. */
    public static Component visiting(String name, Locale locale) {
        return info(pick(locale, "Ты на плоту игрока " + name, "Você está no terreno de " + name,
                "You are on " + name + "'s plot"));
    }

    /** After a teleport to the spawn. */
    public static Component spawn(Locale locale) {
        return info(pick(locale, "Ты на спавне", "Você está no spawn", "You are at the spawn"));
    }

    /** The plot is closed to the player. */
    public static Component closed(String name, Locale locale) {
        return error(pick(locale, "Плот игрока " + name + " закрыт", "O terreno de " + name + " está fechado",
                name + "'s plot is closed"));
    }

    /** The owner opened or closed their plot. */
    public static Component setClosed(boolean closed, Locale locale) {
        return closed
                ? info(pick(locale, "Плот закрыт: гости больше не придут, союз — может",
                        "Terreno fechado: visitantes não entram, a união sim",
                        "Your plot is closed: visitors can't come, your union can"))
                : info(pick(locale, "Плот открыт: к тебе можно прийти через /plot tp",
                        "Terreno aberto: dá para te visitar com /plot tp",
                        "Your plot is open: others can visit with /plot tp"));
    }

    /** The plot already was open or closed. */
    public static Component alreadyClosed(boolean closed, Locale locale) {
        return info(closed
                ? pick(locale, "Плот уже закрыт", "O terreno já está fechado", "Your plot is already closed")
                : pick(locale, "Плот уже открыт", "O terreno já está aberto", "Your plot is already open"));
    }

    /** To a visitor sent to the spawn because the plot was closed. */
    public static Component sentAway(String name, Locale locale) {
        return info(pick(locale, "Игрок " + name + " закрыл плот — ты на спавне",
                name + " fechou o terreno — você está no spawn", name + " closed their plot — you are at the spawn"));
    }

    /** {@code /plot info} outside any plot. */
    public static Component notOnPlot(Locale locale) {
        return info(pick(locale, "Ты не на плоту", "Você não está em um terreno", "You are not on a plot"));
    }

    /** {@code /plot info} on the spawn cell. */
    public static Component spawnCell(Locale locale) {
        return info(pick(locale, "Это спавн, он ничей", "Este é o spawn, não é de ninguém",
                "This is the spawn, nobody's plot"));
    }

    /** {@code /plot info} on a cell nobody owns. */
    public static Component freeCell(int gx, int gz, Locale locale) {
        return info(pick(locale, "Плот " + gx + ";" + gz + " пока ничей", "O terreno " + gx + ";" + gz
                + " ainda não é de ninguém", "Plot " + gx + ";" + gz + " is nobody's yet"));
    }

    /**
     * {@code /plot info} on an owned plot.
     *
     * @param owner   the owner's name
     * @param members the names of the union, without the owner
     */
    public static Component plotInfo(int gx, int gz, String owner, boolean closed, List<String> members,
                                     Locale locale) {
        String state = closed ? pick(locale, "закрыт", "fechado", "closed")
                : pick(locale, "открыт", "aberto", "open");
        String union = members.isEmpty() ? "—" : String.join(", ", members);
        return Component.text()
                .append(Component.text(pick(locale, "Плот ", "Terreno ", "Plot ") + gx + ";" + gz, NamedTextColor.GOLD))
                .append(Component.newline())
                .append(Component.text(pick(locale, "Хозяин: ", "Dono: ", "Owner: ") + owner, NamedTextColor.WHITE))
                .append(Component.newline())
                .append(Component.text(pick(locale, "Гости: ", "Visitas: ", "Visitors: ") + state,
                        closed ? NamedTextColor.YELLOW : NamedTextColor.GREEN))
                .append(Component.newline())
                .append(Component.text(pick(locale, "Союз: ", "União: ", "Union: ") + union, NamedTextColor.WHITE))
                .build();
    }

    /**
     * {@code /plot list}: the plots the player may visit, each name a button to go there.
     *
     * @param names the owners' names, online players only
     */
    public static Component list(List<String> names, Locale locale) {
        if (names.isEmpty()) {
            return info(pick(locale, "Сейчас не к кому сходить", "Agora não há terrenos para visitar",
                    "There is nobody to visit now"));
        }
        List<Component> buttons = names.stream()
                .<Component>map(name -> Component.text("[" + name + "]", NamedTextColor.AQUA)
                        .clickEvent(ClickEvent.runCommand("/plot tp " + name))
                        .hoverEvent(HoverEvent.showText(Component.text("/plot tp " + name))))
                .toList();
        return Component.text()
                .append(Component.text(pick(locale, "Можно сходить: ", "Dá para visitar: ", "You may visit: "),
                        NamedTextColor.GOLD))
                .append(Component.join(JoinConfiguration.separator(Component.space()), buttons))
                .build();
    }

    /**
     * {@code /plot union} without a name: who builds with the player.
     *
     * @param members the names of the player's own union
     * @param hosts   the owners of the plots whose union the player is in
     */
    public static Component unions(List<String> members, List<String> hosts, Locale locale) {
        return Component.text()
                .append(Component.text(pick(locale, "Строят на твоём плоту: ", "Constroem no seu terreno: ",
                        "Building on your plot: ") + (members.isEmpty() ? "—" : String.join(", ", members)),
                        NamedTextColor.WHITE))
                .append(Component.newline())
                .append(Component.text(pick(locale, "Ты строишь у: ", "Você constrói com: ", "You build with: ")
                        + (hosts.isEmpty() ? "—" : String.join(", ", hosts)), NamedTextColor.WHITE))
                .append(Component.newline())
                .append(Component.text(pick(locale, "Позвать: /plot union <ник>", "Chamar: /plot union <nick>",
                        "Invite: /plot union <player>"), NamedTextColor.GRAY))
                .build();
    }

    /** The player tried to invite themselves. */
    public static Component notYourself(Locale locale) {
        return error(pick(locale, "Себя звать не нужно", "Não precisa se chamar", "You can't invite yourself"));
    }

    /** The invited player is already in the union. */
    public static Component alreadyMember(String name, Locale locale) {
        return info(pick(locale, name + " уже в твоём союзе", name + " já está na sua união",
                name + " is already in your union"));
    }

    /** To the owner, after inviting. */
    public static Component invited(String name, Locale locale) {
        return info(pick(locale, "Приглашение отправлено игроку " + name + ", оно ждёт минуту",
                "Convite enviado para " + name + ", ele vale um minuto",
                "Invitation sent to " + name + ", it waits a minute"));
    }

    /** To the invited player: the invitation with the buttons to answer it. */
    public static Component invitation(String host, Locale locale) {
        return Component.text()
                .append(Component.text(pick(locale, host + " зовёт тебя строить на своём плоту ",
                        host + " te convida para construir junto ",
                        host + " invites you to build on their plot "), NamedTextColor.GOLD))
                .append(button(pick(locale, "Принять", "Aceitar", "Accept"), NamedTextColor.GREEN,
                        "/plot accept " + host))
                .append(Component.space())
                .append(button(pick(locale, "Отказаться", "Recusar", "Decline"), NamedTextColor.RED,
                        "/plot deny " + host))
                .build();
    }

    /** There is no waiting invitation from this player. */
    public static Component noInvitation(String name, Locale locale) {
        return error(pick(locale, "Приглашения от " + name + " нет или оно истекло",
                "Não há convite de " + name + " ou ele expirou", "No invitation from " + name + ", or it expired"));
    }

    /** To the new member. */
    public static Component joined(String host, Locale locale) {
        return info(pick(locale, "Теперь ты строишь на плоту игрока " + host + " — руками и кодом",
                "Agora você constrói no terreno de " + host + " — com as mãos e com código",
                "You now build on " + host + "'s plot — by hand and with code"));
    }

    /** To the owner, when the guest accepted. */
    public static Component accepted(String guest, Locale locale) {
        return info(pick(locale, guest + " теперь строит на твоём плоту", guest + " agora constrói no seu terreno",
                guest + " now builds on your plot"));
    }

    /** To the owner, when the guest declined. */
    public static Component declined(String guest, Locale locale) {
        return info(pick(locale, guest + " отказался от приглашения", guest + " recusou o convite",
                guest + " declined the invitation"));
    }

    /** To the guest, after declining. */
    public static Component youDeclined(String host, Locale locale) {
        return info(pick(locale, "Ты отказался от приглашения " + host, "Você recusou o convite de " + host,
                "You declined " + host + "'s invitation"));
    }

    /** The player is not in the owner's union. */
    public static Component notMember(String name, Locale locale) {
        return error(pick(locale, name + " не в твоём союзе", name + " não está na sua união",
                name + " is not in your union"));
    }

    /** The player is not in the union of this owner's plot. */
    public static Component notInUnionOf(String host, Locale locale) {
        return error(pick(locale, "Ты не в союзе игрока " + host, "Você não está na união de " + host,
                "You are not in " + host + "'s union"));
    }

    /** To the owner, after removing a member. */
    public static Component kicked(String guest, Locale locale) {
        return info(pick(locale, guest + " больше не строит на твоём плоту", guest + " não constrói mais no seu terreno",
                guest + " no longer builds on your plot"));
    }

    /** To the removed member. */
    public static Component wasKicked(String host, Locale locale) {
        return info(pick(locale, host + " убрал тебя из союза своего плота", host + " tirou você da união do terreno",
                host + " removed you from their plot's union"));
    }

    /** To the member who left. */
    public static Component left(String host, Locale locale) {
        return info(pick(locale, "Ты больше не строишь на плоту игрока " + host,
                "Você não constrói mais no terreno de " + host, "You no longer build on " + host + "'s plot"));
    }

    /** To the owner, when a member left. */
    public static Component memberLeft(String guest, Locale locale) {
        return info(pick(locale, guest + " вышел из союза твоего плота", guest + " saiu da união do seu terreno",
                guest + " left your plot's union"));
    }

    private static Component button(String label, NamedTextColor color, String command) {
        return Component.text("[" + label + "]", color, TextDecoration.BOLD)
                .clickEvent(ClickEvent.runCommand(command))
                .hoverEvent(HoverEvent.showText(Component.text(command)));
    }

    private static Component info(String text) {
        return Component.text(text, NamedTextColor.YELLOW);
    }

    private static Component error(String text) {
        return Component.text(text, NamedTextColor.RED);
    }
}
