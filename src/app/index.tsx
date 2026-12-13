import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

const keys = [
  ["√", "π", "^", "DEL"],
  ["AC", "(", ")", "%"],
  ["7", "8", "9", "/"],
  ["4", "5", "6", "*"],
  ["1", "2", "3", "-"],
  ["0", ".", "=", "+"],
];

function solve(input: string) {
  try {
    if (!input || !/^[0-9+\-*/().%^√π\s]+$/.test(input)) {
      return "Error";
    }

    let exp = input;
    exp = exp.replace(/π/g, String(Math.PI));
    exp = exp.replace(/√(\d+(\.\d+)?)/g, "Math.sqrt($1)");
    exp = exp.replace(/\^/g, "**");
    exp = exp.replace(/(\d+(\.\d+)?)%/g, "($1/100)");

    const answer = Function("return " + exp)();

    if (!Number.isFinite(answer)) return "Error";

    return String(Number(answer.toFixed(10)));
  } catch (error) {
    return "Error";
  }
}

function getExplanation(input: string, answer: string) {
  let data: string[] = [];

  if (input.includes("√")) {
    data = [
      "Square root means finding a number which gives the original number when multiplied by itself.",
      "We calculate the square root of the given number.",
    ];
  } else if (input.includes("^")) {
    data = [
      "A power tells us how many times a number is multiplied by itself.",
      "We calculate the power of the given number.",
    ];
  } else if (input.includes("%")) {
    data = [
      "Percentage means a value out of 100.",
      "We convert the percentage into a decimal value.",
    ];
  } else if (input.includes("+")) {
    data = [
      "Addition is used to combine numbers.",
      "We add both the given values.",
    ];
  } else if (input.includes("-")) {
    data = [
      "Subtraction is used to find the difference between two numbers.",
      "We subtract the second number from the first.",
    ];
  } else if (input.includes("*")) {
    data = [
      "Multiplication is repeated addition.",
      "We multiply the given numbers.",
    ];
  } else if (input.includes("/")) {
    data = [
      "Division means splitting a number into equal parts.",
      "We divide the first number by the second.",
    ];
  } else {
    data = ["We calculate the given expression."];
  }

  data.push("The final answer is " + answer + ".");
  return data;
}

function CalcButton({
  title,
  type,
  onPress,
}: {
  title: string;
  type: string;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const animate = (value: number) => {
    Animated.spring(scale, {
      toValue: value,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={() => animate(0.94)}
        onPressOut={() => animate(1)}
        android_ripple={{ color: "#48536A" }}
        style={({ pressed }) => [
          styles.key,
          pressed && styles.pressed,
          type === "operator" && styles.operator,
          type === "action" && styles.action,
          type === "equal" && styles.equal,
        ]}
      >
        <Text
          style={[
            styles.keyText,
            type === "operator" && styles.operatorText,
            type === "action" && styles.actionText,
            type === "equal" && styles.equalText,
          ]}
        >
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export default function App() {
  const [input, setInput] = useState("");
  const [answer, setAnswer] = useState("0");
  const [steps, setSteps] = useState<string[]>([]);
  const [oldInput, setOldInput] = useState("");
  const [visible, setVisible] = useState(false);

  const panel = useRef(new Animated.Value(450)).current;

  useEffect(() => {
    if (visible) {
      panel.setValue(450);

      Animated.spring(panel, {
        toValue: 0,
        friction: 9,
        tension: 55,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  function pressKey(key: string) {
    if (key === "AC") {
      setInput("");
      setAnswer("0");
      setSteps([]);
      setOldInput("");
      setVisible(false);
    } else if (key === "DEL") {
      setInput((old) => old.slice(0, -1));
      setAnswer("0");
      setSteps([]);
      setOldInput("");
      setVisible(false);
    } else if (key === "=") {
      if (!input.trim()) return;

      const result = solve(input);

      setAnswer(result);
      setOldInput(input);
      setSteps(getExplanation(input, result));
    } else {
      setInput((old) => old + key);
      setAnswer("0");
      setSteps([]);
      setOldInput("");
      setVisible(false);
    }
  }

  function getType(key: string) {
    if (key === "=") return "equal";
    if (key === "AC" || key === "DEL") return "action";
    if ("+-*/^%".includes(key)) return "operator";
    return "";
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.calculator}>
        <View style={styles.display}>
          <Text style={styles.expression} numberOfLines={2}>
            {input || "0"}
          </Text>

          <Text style={styles.answer} numberOfLines={1}>
            {answer}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            if (steps.length) setVisible(true);
          }}
          style={({ pressed }) => [
            styles.explainBtn,
            pressed && styles.explainPressed,
          ]}
        >
          <Text style={styles.explainIcon}>✦</Text>
          <Text style={styles.explainText}>EXPLAIN</Text>
          <Text style={styles.explainArrow}>→</Text>
        </Pressable>

        <View style={styles.keypad}>
          {keys.map((row, i) => (
            <View style={styles.row} key={i}>
              {row.map((key) => (
                <CalcButton
                  key={key}
                  title={key}
                  type={getType(key)}
                  onPress={() => pressKey(key)}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="none"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setVisible(false)}
          />

          <Animated.View
            style={[styles.panel, { transform: [{ translateX: panel }] }]}
          >
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.eyebrow}>EXPLANATION</Text>
                <Text style={styles.panelTitle}>Let's understand it.</Text>
              </View>

              <Pressable
                style={styles.closeBtn}
                onPress={() => setVisible(false)}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>YOUR CALCULATION</Text>
              <Text style={styles.panelExpr}>{oldInput || "0"}</Text>

              <Text style={styles.label}>STEP-BY-STEP EXPLANATION</Text>

              {steps.map((item, i) => (
                <View style={styles.step} key={i}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{item}</Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#080D19",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },

  calculator: {
    width: "100%",
    maxWidth: 430,
    padding: 22,
    borderWidth: 1,
    borderColor: "#35415C",
    borderRadius: 30,
    backgroundColor: "#0D1424",
    shadowColor: "#8063E9",
    shadowOpacity: 0.2,
    shadowRadius: 22,
    elevation: 10,
  },

  header: {
    alignItems: "center",
    marginBottom: 25,
  },

  title: {
    color: "#A78BFA",
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 5,
  },

  subtitle: {
    color: "#64748B",
    fontSize: 9,
    letterSpacing: 3,
    marginTop: 5,
  },

  display: {
    minHeight: 115,
    justifyContent: "flex-end",
    alignItems: "flex-end",
    paddingVertical: 15,
  },

  expression: {
    color: "#94A3B8",
    fontSize: 23,
    textAlign: "right",
  },

  answer: {
    color: "#FFFFFF",
    fontSize: 43,
    fontWeight: "700",
    marginTop: 8,
  },

  explainBtn: {
    height: 46,
    borderRadius: 14,
    backgroundColor: "#211B3D",
    borderWidth: 1,
    borderColor: "#8063C9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 15,
    gap: 10,
    elevation: 4,
  },

  explainPressed: {
    backgroundColor: "#382B5B",
    borderColor: "#BCA7FF",
  },

  explainIcon: {
    color: "#C4B5FD",
    fontSize: 17,
  },

  explainText: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },

  explainArrow: {
    color: "#A78BFA",
    fontSize: 17,
  },

  keypad: {
    gap: 10,
  },

  row: {
    flexDirection: "row",
    gap: 10,
  },

  key: {
    height: 58,
    borderRadius: 16,
    backgroundColor: "#1A2436",
    borderWidth: 1,
    borderColor: "#35435A",
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
  },

  pressed: {
    backgroundColor: "#39465D",
    borderColor: "#8494B0",
    elevation: 0,
  },

  keyText: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "600",
  },

  operator: {
    backgroundColor: "#25213E",
    borderColor: "#514477",
  },

  operatorText: {
    color: "#BCA7FF",
  },

  action: {
    backgroundColor: "#303044",
    borderColor: "#55556E",
  },

  actionText: {
    color: "#F0A5B5",
    fontSize: 16,
  },

  equal: {
    backgroundColor: "#8057E8",
    borderColor: "#A98AFF",
    elevation: 6,
  },

  equalText: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "800",
  },

  overlay: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.65)",
  },

  panel: {
    width: "88%",
    maxWidth: 380,
    height: "100%",
    backgroundColor: "#111827",
    borderLeftWidth: 1,
    borderLeftColor: "#55418C",
    padding: 24,
    paddingTop: 55,
    elevation: 15,
  },

  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  eyebrow: {
    color: "#A78BFA",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 3,
  },

  panelTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "700",
    marginTop: 8,
  },

  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#252440",
    justifyContent: "center",
    alignItems: "center",
  },

  closeText: {
    color: "#FFFFFF",
    fontSize: 25,
  },

  divider: {
    height: 1,
    backgroundColor: "#29354A",
    marginVertical: 22,
  },

  label: {
    color: "#8492A8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 20,
    marginBottom: 12,
  },

  panelExpr: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "700",
  },

  step: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
    gap: 13,
  },

  badge: {
    width: 27,
    height: 27,
    borderRadius: 9,
    backgroundColor: "#30264F",
    justifyContent: "center",
    alignItems: "center",
  },

  badgeText: {
    color: "#C4B5FD",
    fontWeight: "800",
  },

  stepText: {
    flex: 1,
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 23,
  },

  resultBox: {
    marginTop: 15,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#211B3D",
    borderWidth: 1,
    borderColor: "#55418C",
  },

  resultLabel: {
    color: "#A78BFA",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },

  resultValue: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 10,
  },
});
