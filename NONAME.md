# noname-engine

An unofficial fork based on the [T3 Code](https://github.com/pingdotgg/t3code) source code. It is not made, endorsed or
supported by T3. The name is a placeholder.

It is the desktop home of our game engine: a chat where people build a game with AI agents, one click away from the
running game.

## Branches

- `main` mirrors upstream exactly. Never commit to it.
- `noname-engine` holds our changes, on top of an upstream release tag.

## Updating

```sh
git fetch upstream main --tags
git push origin upstream/main:main
git switch noname-engine
git merge v0.1.19   # the newest upstream release
vp i
vp test run apps/web/src/noname apps/desktop/src/app scripts/dev-runner.test.ts
```

## What we change

On a conflict in `src/i18n/translations`, take upstream's files and run `vp run i18n:generate` in `apps/web`.

Keep changes in our own files. Touch an upstream file only with a line or two that calls into them.

| Where                                                                                     | What                                                                                                                |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/noname/`                                                                    | the Chat/Game switch and our colours                                                                                |
| `apps/mobile/src/noname/`                                                                 | the phone's Game view and the button that opens it                                                                  |
| `packages/shared/src/gameTarget.ts`                                                       | which action is the game, and whether it runs; shared by desktop and phone                                          |
| `Stack.tsx`, `ThreadHeader.tsx`, `AppSymbol.android.tsx`                                  | the phone's route, button and icon for the Game view                                                                |
| `noname/brand.ts`                                                                         | puts our name over "T3 Code" and switches usage tracking to T3 off while bundling, so upstream code stays untouched |
| `.github/README.md`                                                                       | the front page on GitHub, shown instead of the upstream README                                                      |
| `noname/assets/icon.svg`                                                                  | our icon; `node noname/buildIcons.mjs` renders every size after a merge                                             |
| `apps/desktop/src/noname/`                                                                | lets the picker find things inside a running game                                                                   |
| `PageWorld.ts`, `PickPreload.ts`                                                          | ask the game what is under the pointer, and show its name                                                           |
| `PreviewView.tsx`                                                                         | shows the chat beside the game after picking something, and lends its annotate button to Game mode                  |
| `ServerBrowserSurface.tsx`                                                                | says who controls a streamed page, so Game mode can hide that row                                                   |
| `ChatView.tsx`                                                                            | one import and the `<ModeSwitch>` beside the panel controls                                                         |
| `t3WordmarkPath.ts`, `SidebarChrome.tsx`, `standalone-page.tsx`                           | our mark and name in place of the logo                                                                              |
| `DesktopStatePaths.ts`, `DesktopUserData.ts`, `os-jank.ts`, `browser.ts`, `dev-runner.ts` | data lives in `~/.noname-engine`, never in a real T3 Code's `~/.t3`                                                 |
| `DesktopEnvironment.ts`, `electron-launcher.mjs`, `build-desktop-artifact.ts`             | our own app IDs                                                                                                     |

## The game

On the phone a gamepad button in the thread's header opens the game full screen. The way back to the chat sits beside the
camera. The view is always sideways, and `withAndroidTabletOrientation.cjs` lets it turn on Android phones, which the app
otherwise keeps upright. iPhones reach the computer's pages through a plain `http` stand-in address, so games get WebGL there, not WebGPU.

The Game button uses the first project action that has a preview URL, or one from the project's `t3.json`. It starts the
game when nothing answers there, and asks once before it runs a command that came from the repository.

Game mode shows nothing but the game: `noname.css` hides the browser bar and tabs. They are there again in the view beside
the chat, for testing the game as a web page.

The pick button beside Chat and Game, or the annotate button in the browser bar, picks things in the game. The engine marks them with `<game-object>` elements and
explains them through `window.gameDev`; the app only asks. Games made with something else are one picture to it.

Tools for looking inside a game (assets, objects, pausing) belong to the engine's own dev mode, not here.

## Before the first packaged release

- The app still registers the `t3code://` link scheme, which a real T3 Code on the same computer also uses.
- The installer artwork in `apps/desktop/resources` and the permission texts in `build-desktop-artifact.ts` still name T3 Code.
- Texts the server writes still say "T3 Code", and other languages show the renamed sentences in English.
- The update feed, T3 Connect and the mobile app point at T3.
