# Calculator App

A calculator app built with React Native and Expo. It shows the answer and also explains, step by step, how it got there.

## Features

- Add, subtract, multiply and divide
- Power (`^`), square root (`√`), percentage (`%`), brackets and `π`
- Implied multiplication, so `2(3)`, `2π` and `2√9` work
- Correct order of operations (BODMAS)
- Typing an operator after `=` carries on from the answer
- **Explain** button that opens a panel showing each step of the calculation
- Clear error messages for things like dividing by zero or an unclosed bracket
- Fits different phone sizes, with a two-column layout when the phone is sideways

## How to run

1. Download the project
2. Install dependencies

   ```bash
   npm install
   ```

3. Start the app

   ```bash
   npx expo start
   ```

4. Open it in Expo Go on your phone (scan the QR code), or press `w` to open it in the browser

## Keys

| Key       | What it does                          |
| --------- | ------------------------------------- |
| `AC`      | Clears everything                     |
| `DEL`     | Deletes the last character            |
| `=`       | Calculates the answer                 |
| `EXPLAIN` | Shows the steps (available after `=`) |

## Project structure

```
src/
  styles.ts      all the styles
  app/
    index.tsx    the calculator screen and logic
```

## Built with

- [React Native](https://reactnative.dev)
- [Expo](https://expo.dev) and Expo Router
- TypeScript

Made by Saiprasad Naik
