# tennis-doppel

Zeigt für ein Tennis-Mannschaftsspiel alle möglichen Doppelaufstellungen.

**App:** https://emanuelpf.github.io/tennis-doppel/

Die 6 Doppelspieler werden in der Reihenfolge der Mannschaftsmeldung eingegeben (Platzziffer 1–6).
Regeln: Die Summe der Platzziffern eines Doppels darf nicht größer sein als die des folgenden Doppels,
bei gleicher Summe ist die Reihenfolge frei. Die Nr. 1 darf nicht im dritten Doppel spielen.
Das ergibt 15 Paarungen bzw. 22 mögliche Aufstellungen.

Feste Paare: Spieler, die zusammen spielen sollen, lassen sich als Paar festlegen.
Angezeigt werden dann nur noch die dazu passenden Aufstellungen.

Vorhand/Rückhand: Pro Spieler lässt sich mit VH oder RH eine Seite angeben, ohne Angabe gelten beide.
Zwei Spieler derselben Seite spielen dann nicht zusammen, außer sie sind als festes Paar festgelegt.

Die Reihenfolge der Spieler lässt sich durch Ziehen ändern, Seite und festes Paar wandern mit.
Jede Aufstellung lässt sich als Text teilen.
Zum Ausprobieren trägt die Hilfe (i) auf Wunsch Beispielnamen ein, solange noch keine Namen eingegeben sind.

Namen, Seiten und feste Paare werden nur lokal im Browser gespeichert.

Tests: [`tests.html`](tests.html) im Browser öffnen.
