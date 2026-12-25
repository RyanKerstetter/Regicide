# Regicide

A free, cooperative card game for 1–4 players that runs in the browser. Players team up to
defeat twelve royals (four Jacks, then four Queens, then four Kings) using an ordinary
52-card deck plus two Jokers. Online play needs no accounts and no game server: one player
hosts a room and the others join with a four-letter code or the invite link.

This is a fan-made version of the cooperative card game **Regicide** by Badgers From Mars.
It is not affiliated with or endorsed by Badgers From Mars, and it uses none of their
artwork.

## Features

- **Solo or 2–4 players online.** Hosting gives you a room code. Friends type the code on
  the main menu, or open the invite link (the address-bar URL, `…/?room=CODE`).
- **Eight card styles**, switchable at any time in Options: Clarity (four-colour suits),
  Usurper's Court, Cathedral Glass, Heraldry, Gilded Court, English Pattern, Classic Vector
  and Pixel Parlour.
- **Seven table backgrounds**, also switchable: Card Room Felt, Jester's Motley, Gilded
  Lattice, Banner Chevrons, Court Tiles, Throne Rays and Crowned Damask.
- **Animated cards.** Cards fly in from the deck when you draw, lift and straighten when you
  hover, and fly to the table when you play. Your hand fans along a curve.
- **Table information:** each ally's card count and whose turn it is, a damage preview
  before you attack, enemy health, attack and shields, Court progress, and a battle log.
- **Rejoin after a refresh.** Reloading the page returns you to your seat, and a host who
  reloads reopens the same room.
- Works on desktop and phone, in portrait or landscape. Includes sound effects, three
  animation speeds and a reduced-motion setting.

## Running it locally

You need [Node.js](https://nodejs.org/) 22 or newer.

```sh
npm install
npm run dev
```

Open the address Vite prints, normally http://localhost:5173. `npm run dev` also listens on
your local network, so other devices on the same Wi-Fi can open the "Network" address it
prints.

Other scripts:

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `npm test`          | Rules-engine unit tests (Vitest)               |
| `npm run typecheck` | TypeScript check with no output                |
| `npm run build`     | Type-check, then build the static site in `dist/` |
| `npm run preview`   | Serve the built `dist/` locally                |
| `npm start`         | Serve the built `dist/` with the production server |

## Hosting it for free

`npm run build` produces a fully static site in `dist/`. All paths are relative, so it
works from a domain root or from a sub-folder. Any static host will do:

- **GitHub Pages:** publish the contents of `dist/`, for example with the
  `actions/upload-pages-artifact` and `actions/deploy-pages` actions, or by pushing `dist/`
  to a `gh-pages` branch.
- **Netlify / Cloudflare Pages:** set the build command to `npm run build` and the output
  directory to `dist`. With Netlify you can also drag the `dist/` folder onto
  app.netlify.com/drop.
- **[Game Host](https://github.com/RyanKerstetter/Host):** on the server, run
  `sudo gamehost add regicide https://github.com/RyanKerstetter/Regicide`. It builds the
  game, runs `npm start`, and updates itself on every push to `main`.
- **itch.io:** zip the *contents* of `dist/` (with `index.html` at the top level), upload
  it as an HTML game, and tick "This file will be played in the browser".

## How online play works

The game runs in the host's browser. When you host, your browser registers the room code
with the free public [PeerJS](https://peerjs.com/) signalling service. Guests then connect
straight to you over WebRTC.

- The host runs the rules engine and sends each player only what they are allowed to see.
  For example, other players' hands are reduced to card counts.
- Reloading is safe: guests reclaim their seat, and a host who reloads gets the same room
  back. If the host closes the tab for good, the game ends.
- The signalling service only introduces players to each other. Game traffic goes
  directly between browsers.

### Optional settings

Set these in a `.env.local` file before running `npm run dev` or `npm run build`:

| Variable | Purpose |
| --- | --- |
| `VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH`, `VITE_PEER_KEY`, `VITE_PEER_SECURE` | Use your own [PeerServer](https://github.com/peers/peerjs-server) instead of the public one. |
| `VITE_ICE_SERVERS` | JSON array of ICE servers, e.g. `[{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]` |

Some strict networks (certain corporate, school or mobile networks) block direct WebRTC
connections. If players on those networks can't connect, add a TURN server with
`VITE_ICE_SERVERS`.

## Rules in brief

The in-game **How to play** screen has the full rules. In short:

1. **Attack** with one card, or with a combo: an Ace plus one other card, or 2–4 cards of
   the same rank totalling 10 or less. You may pass instead, unless every other player
   passed on their last turn. In solo you can't pass.
2. **Suit powers** trigger on the attack value, unless the enemy is immune to that suit:
   - ♥ Hearts return cards from the discard pile to the deck.
   - ♦ Diamonds draw cards for the team.
   - ♣ Clubs deal double damage.
   - ♠ Spades shield you from the enemy's attack.
3. **Damage.** If the royal falls, there's no counterattack and you take another turn
   against the next one. A royal defeated with exactly its remaining health goes on top of
   the deck for the team to use.
4. **Counterattack.** Discard cards worth at least the enemy's attack (minus shields). If
   you can't, the team loses.

A Joker cancels the enemy's immunity, skips the counterattack and lets you choose who goes
next. In solo play you instead get two Joker powers, each of which refills your hand.

| Players | Hand size | Jokers in deck |
| ------: | --------: | -------------: |
| 1 | 8 | 0 (2 Joker powers) |
| 2 | 7 | 0 |
| 3 | 6 | 1 |
| 4 | 5 | 2 |

## Adding a card style or background

- **Card style:** add an entry to `CARD_PACKS` in `src/packs/cardPacks.ts`. A style either
  points at image files in `public/assets/cards/<name>/` (named like `10H.webp`, `QS.webp`,
  `X1.webp` for the Jokers) or draws its cards in code, as `src/packs/svgCards.ts` does.
  Set `aspect` (height ÷ width) and `radius` to match the art.
- **Background:** add an entry to `BACKGROUNDS` in `src/packs/backgrounds.ts`, drawn
  as CSS gradients or a small SVG tile, as the existing ones are.

Both menus build themselves from those lists, so a new entry shows up in Options
automatically.

## Project layout

```
src/
  game/      rules engine: cards, seeded shuffling, state, actions, per-player views
  net/       PeerJS host and guest sessions, message protocol, reconnect handling
  packs/     card styles and backgrounds
  ui/        menu, lobby, options and rules screens
  ui/table/  table layout, animated card layer, HUD and effects
  styles/    all CSS
server/      small static web server for `npm start`
tests/       rules-engine tests, including thousands of randomly played games
public/assets/  card images
```

## Credits and licences

| Asset | Author / source | Licence |
| --- | --- | --- |
| English Pattern card faces | Dmitry Fomin, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:English_pattern_playing_cards_deck.svg) | CC0 1.0 |
| Classic Vector card faces | Byron Knoll, [Vector Playing Cards](https://github.com/notpeter/Vector-Playing-Cards) | Public domain |
| Cinzel, Inter fonts | via [Fontsource](https://fontsource.org/) | SIL Open Font License 1.1 |
| PeerJS | [peers/peerjs](https://github.com/peers/peerjs) | MIT |

The Clarity, Usurper's Court, Cathedral Glass, Heraldry, Pixel Parlour and Gilded Court cards, the card
backs and Jokers used with the English and Classic faces, and all of the backgrounds are
original art
created for this project in code. The Credits screen in the game lists the same
information.
