# Pinky — Reactive Gherkin Game

A small canvas platformer built with **Vite**, **TypeScript**, and **RxJS** that implements the following BDD scenarios:

```
Scenario Jumping
As Pinky
Given that I am standing on the ground
When the space key is pressed
Then I jump
And the jump sound is played

Scenario Gravity
As Pinky
Given that I am Bound to Gravity
When time advances
Then gravity accelerates me downwards

Scenario Landing
As Pinky
Given that I am falling
When I hit the ground
Then I stop falling

Scenario Collecting a coin
As Pinky
Given that a coin is available
When I touch the coin
Then I collect the coin
And my score increases
And the collection sound is played
```

## Run

```bash
npm install
npm run dev
```

Open the printed URL, click the page once (to unlock audio), then press **Space** to jump and collect the gold coins.

## How the scenarios map to RxJS

- **Keyboard** → `fromEvent(document, 'keydown')` filtered on Space
- **Time / physics** → `animationFrames()` driving a `scan` reducer
- **Jump** only allowed when `onGround`
- **Gravity** applied every tick when not on ground
- **Landing** clamps Y and zeros velocity on contact
- **Coins** tested by distance; collection mutates score + plays tone
- **Sounds** use the Web Audio API (simple oscillator beeps)

State is a pure reducer inside `scan`. Rendering is a pure side-effect subscription.

## Stack

- Vite 6 + TypeScript
- RxJS 7
- Canvas 2D + Web Audio
