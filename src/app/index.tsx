import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { styles } from "../styles";

type Op = "+" | "-" | "*" | "/" | "^";
type Node =
  | { type: "num"; value: number; label?: string }
  | { type: "neg"; child: Node }
  | { type: "percent"; child: Node }
  | { type: "sqrt"; child: Node }
  | { type: "group"; child: Node }
  | { type: "bin"; op: Op; left: Node; right: Node };

type Step = { text: string; after?: string };
type Candidate = { node: Node; depth: number; rank: number; order: number };

const OP_NAMES: Record<Op, string> = {
  "+": "Addition",
  "-": "Subtraction",
  "*": "Multiplication",
  "/": "Division",
  "^": "Power",
};

const OP_SYMBOLS: Record<Op, string> = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": "÷",
  "^": "^",
};

function formatNumber(n: number, digits = 12): string {
  if (n === 0) return "0";

  const abs = Math.abs(n);
  let text: string;

  if (abs >= 1e12 || abs < 1e-6) {
    text = n
      .toExponential(digits - 1)
      .replace(/\.?0+e/, "e")
      .replace("e+", "e");
  } else {
    text = String(Number(n.toPrecision(digits)));
  }

  return text.replace(/-/g, "−");
}

function parse(input: string): Node {
  const src = input
    .replace(/\s+/g, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-");

  let pos = 0;
  const peek = () => src.charAt(pos);
  function expression(): Node {
    let left = term();
    while (peek() === "+" || peek() === "-") {
      const op: Op = peek() === "+" ? "+" : "-";
      pos++;
      left = { type: "bin", op, left, right: term() };
    }
    return left;
  }
  function term(): Node {
    let left = unary();
    while (pos < src.length) {
      const c = peek();
      if (c === "*" || c === "/") {
        const op: Op = c === "*" ? "*" : "/";
        pos++;
        left = { type: "bin", op, left, right: unary() };
      } else if (c === "(" || c === "π" || c === "√" || /[0-9.]/.test(c)) {
        // implied multiplication, like 2(3) or 2π
        left = { type: "bin", op: "*", left, right: unary() };
      } else {
        break;
      }
    }
    return left;
  }

  function unary(): Node {
    if (peek() === "-") {
      pos++;
      return { type: "neg", child: unary() };
    }
    if (peek() === "+") {
      pos++;
      return unary();
    }
    return power();
  }

  function power(): Node {
    const base = postfix();
    if (peek() === "^") {
      pos++;
      return { type: "bin", op: "^", left: base, right: unary() };
    }
    return base;
  }
  function postfix(): Node {
    let node = primary();
    while (peek() === "%") {
      pos++;
      node = { type: "percent", child: node };
    }
    return node;
  }

  function primary(): Node {
    const c = peek();

    if (c === "(") {
      pos++;
      const inner = expression();
      if (peek() !== ")") throw new Error("missing )");
      pos++;
      return { type: "group", child: inner };
    }

    if (c === "π") {
      pos++;
      return { type: "num", value: Math.PI, label: "π" };
    }

    if (c === "√") {
      pos++;
      return { type: "sqrt", child: postfix() };
    }

    const match = /^(\d+\.?\d*|\.\d+)(e-?\d+)?/.exec(src.slice(pos));
    if (!match) throw new Error("number expected");
    pos += match[0].length;
    if (peek() === ".") throw new Error("bad number");
    return { type: "num", value: Number(match[0]) };
  }

  const result = expression();
  if (pos < src.length) throw new Error("unexpected " + peek());
  return result;
}

function tryParse(expr: string): Node | null {
  try {
    return parse(expr);
  } catch {
    return null;
  }
}

function evaluate(node: Node): number {
  switch (node.type) {
    case "num":
      return node.value;
    case "neg":
      return -evaluate(node.child);
    case "percent":
      return evaluate(node.child) / 100;
    case "sqrt":
      return Math.sqrt(evaluate(node.child));
    case "group":
      return evaluate(node.child);
    case "bin": {
      const a = evaluate(node.left);
      const b = evaluate(node.right);
      if (node.op === "+") return a + b;
      if (node.op === "-") return a - b;
      if (node.op === "*") return a * b;
      if (node.op === "/") return a / b;
      return Math.pow(a, b);
    }
  }
}

function calculate(expr: string): string {
  const tree = tryParse(expr);
  if (!tree) return "Error";

  const result = evaluate(tree);
  if (!Number.isFinite(result)) return "Error";

  return formatNumber(result);
}

function toText(node: Node, wrapNegative = false): string {
  switch (node.type) {
    case "num": {
      const text = node.label ?? formatNumber(node.value, 8);
      return node.value < 0 && wrapNegative ? `(${text})` : text;
    }
    case "neg":
      return "−" + toText(node.child, true);
    case "group":
      return "(" + toText(node.child) + ")";
    case "percent":
      return toText(node.child, true) + "%";
    case "sqrt":
      return "√" + toText(node.child, true);
    case "bin":
      return (
        toText(node.left, node.op === "^") +
        ` ${OP_SYMBOLS[node.op]} ` +
        toText(node.right, true)
      );
  }
}
function simplify(node: Node): Node {
  switch (node.type) {
    case "num":
      return node;
    case "group": {
      const child = simplify(node.child);
      return child.type === "num" ? child : { type: "group", child };
    }
    case "neg": {
      const child = simplify(node.child);
      return child.type === "num"
        ? { type: "num", value: -child.value }
        : { type: "neg", child };
    }
    case "percent":
      return { type: "percent", child: simplify(node.child) };
    case "sqrt":
      return { type: "sqrt", child: simplify(node.child) };
    case "bin":
      return {
        type: "bin",
        op: node.op,
        left: simplify(node.left),
        right: simplify(node.right),
      };
  }
}
function replaceNode(tree: Node, target: Node, replacement: Node): Node {
  if (tree === target) return replacement;

  switch (tree.type) {
    case "num":
      return tree;
    case "group":
    case "neg":
    case "percent":
    case "sqrt":
      return { ...tree, child: replaceNode(tree.child, target, replacement) };
    case "bin":
      return {
        ...tree,
        left: replaceNode(tree.left, target, replacement),
        right: replaceNode(tree.right, target, replacement),
      };
  }
}

function countOperations(node: Node): number {
  switch (node.type) {
    case "num":
      return 0;
    case "group":
    case "neg":
      return countOperations(node.child);
    case "percent":
    case "sqrt":
      return 1 + countOperations(node.child);
    case "bin":
      return 1 + countOperations(node.left) + countOperations(node.right);
  }
}
function findCandidates(node: Node, depth: number, found: Candidate[]): void {
  switch (node.type) {
    case "num":
      return;

    case "group":
      findCandidates(node.child, depth + 1, found);
      return;

    case "neg":
      findCandidates(node.child, depth, found);
      return;

    case "bin": {
      if (node.left.type === "num" && node.right.type === "num") {
        let rank = 3;
        if (node.op === "^") rank = 1;
        else if (node.op === "*" || node.op === "/") rank = 2;

        found.push({ node, depth, rank, order: found.length });
        return;
      }
      findCandidates(node.left, depth, found);
      findCandidates(node.right, depth, found);
      return;
    }
    default: {
      if (node.child.type === "num") {
        found.push({ node, depth, rank: 1, order: found.length });
        return;
      }
      findCandidates(node.child, depth, found);
    }
  }
}

function explain(expr: string, answer: string): Step[] {
  const root = tryParse(expr);

  if (!root) {
    return [
      {
        text: "This expression is incomplete or has a mistake. Check that every bracket is closed and every operator has a number on both sides.",
      },
    ];
  }

  const steps: Step[] = [];
  let current = simplify(root);
  const totalOps = countOperations(current);

  if (totalOps === 0) {
    steps.push({
      text: "There is nothing to calculate yet. The expression is already a single number.",
    });
  } else if (totalOps > 1) {
    steps.push({
      text: "With more than one operation we follow the order of operations (BODMAS): brackets first, then powers and roots, then multiplication and division, then addition and subtraction.",
      after: toText(current),
    });
  }
  for (let i = 0; i < 100; i++) {
    const candidates: Candidate[] = [];
    findCandidates(current, 0, candidates);
    if (candidates.length === 0) break;
    candidates.sort(
      (a, b) => b.depth - a.depth || a.rank - b.rank || a.order - b.order,
    );

    const { node, depth } = candidates[0];
    const result = evaluate(node);

    let text = "";
    let problem = "";

    if (
      node.type === "bin" &&
      node.left.type === "num" &&
      node.right.type === "num"
    ) {
      text = `${OP_NAMES[node.op]}: ${toText(node.left, true)} ${OP_SYMBOLS[node.op]} ${toText(node.right, true)}`;
      if (node.op === "/" && node.right.value === 0) {
        problem = "dividing by zero is not possible, so there is no answer.";
      }
    } else if (node.type === "sqrt" && node.child.type === "num") {
      text = "Square root: √" + toText(node.child, true);
      if (node.child.value < 0) {
        problem = "a negative number has no real square root.";
      }
    } else if (node.type === "percent" && node.child.type === "num") {
      const part = toText(node.child, true);
      text = `Percentage: ${part}% means ${part} ÷ 100`;
    }

    if (problem) {
      steps.push({ text: `${text} — ${problem}` });
      return steps;
    }

    if (!Number.isFinite(result)) {
      steps.push({
        text: `${text} — this is not a finite number, so there is no usable answer.`,
      });
      return steps;
    }

    text += " = " + formatNumber(result, 8);
    if (depth > 0) text = "Brackets first — " + text;

    current = simplify(
      replaceNode(current, node, { type: "num", value: result }),
    );
    steps.push({ text, after: toText(current) });
  }

  steps.push({ text: `So the final answer is ${answer}.` });
  return steps;
}

const KEYS = [
  ["√", "π", "^", "DEL"],
  ["AC", "(", ")", "%"],
  ["7", "8", "9", "÷"],
  ["4", "5", "6", "×"],
  ["1", "2", "3", "−"],
  ["0", ".", "=", "+"],
];

const OPERATOR_KEYS = ["+", "−", "×", "÷", "^", "%"];

type KeyKind = "" | "operator" | "action" | "equal";

function getKeyKind(key: string): KeyKind {
  if (key === "=") return "equal";
  if (key === "AC" || key === "DEL") return "action";
  if (OPERATOR_KEYS.includes(key)) return "operator";
  return "";
}

type KeyProps = {
  label: string;
  kind: KeyKind;
  height: number;
  onPress: () => void;
};

function Key({ label, kind, height, onPress }: KeyProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const squish = (to: number) => {
    Animated.timing(scale, {
      toValue: to,
      duration: 70,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        onPressIn={() => squish(0.94)}
        onPressOut={() => squish(1)}
        android_ripple={{ color: "#48536A" }}
        style={({ pressed }) => [
          styles.key,
          { height },
          kind === "operator" && styles.operatorKey,
          kind === "action" && styles.actionKey,
          kind === "equal" && styles.equalKey,
          pressed && styles.keyPressed,
        ]}
      >
        <Text
          style={[
            styles.keyText,
            kind === "operator" && styles.operatorText,
            kind === "action" && styles.actionText,
            kind === "equal" && styles.equalText,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const PANEL_OFFSET = 450;

export default function App() {
  const { width, height } = useWindowDimensions();
  const compact = height < 700;
  const landscape = width > height && height < 500;

  const [expr, setExpr] = useState("");
  const [answer, setAnswer] = useState("0");
  const [solvedExpr, setSolvedExpr] = useState("");
  const [steps, setSteps] = useState<Step[]>([]);
  const [justSolved, setJustSolved] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const slide = useRef(new Animated.Value(PANEL_OFFSET)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  const canExplain = steps.length > 0;
  useEffect(() => {
    if (!panelOpen) return;

    slide.setValue(PANEL_OFFSET);
    fade.setValue(0);

    Animated.parallel([
      Animated.spring(slide, {
        toValue: 0,
        friction: 9,
        tension: 55,
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [panelOpen, slide, fade]);

  const closePanel = () => {
    Animated.parallel([
      Animated.timing(slide, {
        toValue: PANEL_OFFSET,
        duration: 240,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setPanelOpen(false);
    });
  };
  const animateAnswer = () => {
    pop.setValue(0);
    Animated.timing(pop, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handleKey = (key: string) => {
    if (key === "AC") {
      setExpr("");
      setAnswer("0");
      setSolvedExpr("");
      setSteps([]);
      setJustSolved(false);
      return;
    }

    if (key === "DEL") {
      setJustSolved(false);
      setExpr((prev) => prev.slice(0, -1));
      return;
    }

    if (key === "=") {
      if (!expr) return;

      const result = calculate(expr);
      setAnswer(result);
      setSolvedExpr(expr);
      setSteps(explain(expr, result));
      setJustSolved(true);
      animateAnswer();
      return;
    }
    // an operator after a result continues from it, anything else starts over
    if (justSolved) {
      setJustSolved(false);
      if (OPERATOR_KEYS.includes(key) && answer !== "Error") {
        setExpr(answer + key);
      } else {
        setExpr(key);
      }
      return;
    }

    setExpr((prev) => prev + key);
  };

  const keyHeight = landscape ? 40 : compact ? 48 : 58;

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.scrollContent,
          { padding: compact ? 8 : 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.calculator,
            landscape && styles.calculatorWide,
            { padding: compact ? 14 : 22 },
          ]}
        >
          <View style={landscape && styles.leftPane}>
            <View
              style={[styles.header, { marginBottom: compact ? 12 : 25 }]}
            ></View>

            <View style={[styles.display, { minHeight: compact ? 90 : 115 }]}>
              <Text
                style={styles.expr}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
              >
                {expr || "0"}
              </Text>

              <Animated.View
                style={[
                  styles.answerWrap,
                  {
                    opacity: pop,
                    transform: [
                      {
                        translateY: pop.interpolate({
                          inputRange: [0, 1],
                          outputRange: [10, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <Text
                  style={[styles.answer, { fontSize: compact ? 36 : 43 }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.4}
                >
                  {answer}
                </Text>
              </Animated.View>
            </View>

            <Pressable
              disabled={!canExplain}
              onPress={() => setPanelOpen(true)}
              style={({ pressed }) => [
                styles.explainBtn,
                { height: compact ? 42 : 46 },
                !canExplain && styles.explainOff,
                pressed && styles.explainBtnPressed,
              ]}
            >
              <Text style={styles.explainIcon}>✦</Text>
              <Text style={styles.explainLabel}>EXPLAIN</Text>
              <Text style={styles.explainArrow}>→</Text>
            </Pressable>
          </View>

          <View style={[styles.keypad, landscape && styles.rightPane]}>
            {KEYS.map((row, i) => (
              <View style={styles.row} key={i}>
                {row.map((k) => (
                  <Key
                    key={k}
                    label={k}
                    kind={getKeyKind(k)}
                    height={keyHeight}
                    onPress={() => handleKey(k)}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={panelOpen}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={closePanel}
      >
        <View style={styles.overlay}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              styles.backdrop,
              { opacity: fade },
            ]}
          />
          <Pressable style={StyleSheet.absoluteFill} onPress={closePanel} />

          <Animated.View
            style={[styles.panel, { transform: [{ translateX: slide }] }]}
          >
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.eyebrow}>EXPLANATION</Text>
                <Text style={styles.panelTitle}>Let's understand it.</Text>
              </View>

              <Pressable style={styles.closeBtn} onPress={closePanel}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>YOUR CALCULATION</Text>
              <Text style={styles.panelExpr}>{solvedExpr || "0"}</Text>

              <Text style={styles.label}>STEP-BY-STEP EXPLANATION</Text>

              {steps.map((step, i) => (
                <View style={styles.step} key={i}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepBadgeText}>{i + 1}</Text>
                  </View>

                  <View style={styles.stepBody}>
                    <Text style={styles.stepText}>{step.text}</Text>
                    {step.after !== undefined && (
                      <View style={styles.afterBox}>
                        <Text style={styles.afterText}>{step.after}</Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}

              <View style={styles.resultBox}>
                <Text style={styles.resultLabel}>FINAL ANSWER</Text>
                <Text style={styles.resultValue}>{answer}</Text>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}
