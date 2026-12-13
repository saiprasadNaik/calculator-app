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

const buttons = [
  ["√", "π", "^", "DEL"],
  ["AC", "(", ")", "%"],
  ["7", "8", "9", "/"],
  ["4", "5", "6", "*"],
  ["1", "2", "3", "-"],
  ["0", ".", "=", "+"],
];

type ButtonProps = {
  label: string;
  type: string;
  onPress: () => void;
};

function calculate(expression: string): string {
  try {
    let value = expression;

    value = value.replace(/π/g, String(Math.PI));
    value = value.replace(/√(\d+(\.\d+)?)/g, "Math.sqrt($1)");
    value = value.replace(/\^/g, "**");
    value = value.replace(/(\d+(\.\d+)?)%/g, "($1/100)");

    if (!/^[0-9+\-*/().\s*Math.sqrt]+$/.test(value)) {
      return "Error";
    }

    const result = Function(`return (${value})`)();

    if (!Number.isFinite(result)) {
      return "Error";
    }

    return String(Number(result.toFixed(10)));
  } catch {
    return "Error";
  }
}

function explainCalculation(expression: string, answer: string): string[] {
  let explanation: string[] = [];

  if (expression.includes("√")) {
    explanation.push(
      "A square root finds a number that gives the original number when multiplied by itself.",
    );
    explanation.push("We calculate the square root of the given number.");
  } else if (expression.includes("^")) {
    explanation.push(
      "An exponent tells us how many times a number is multiplied by itself.",
    );
    explanation.push("We calculate the given power.");
  } else if (expression.includes("%")) {
    explanation.push("A percentage means a value out of 100.");
    explanation.push("We convert the percentage into a decimal.");
  } else if (expression.includes("+")) {
    explanation.push("Addition means combining numbers.");
    explanation.push("We add the given values.");
  } else if (expression.includes("-")) {
    explanation.push(
      "Subtraction means finding the difference between numbers.",
    );
    explanation.push("We subtract the second number from the first.");
  } else if (expression.includes("*")) {
    explanation.push("Multiplication is repeated addition.");
    explanation.push("We multiply the given numbers.");
  } else if (expression.includes("/")) {
    explanation.push("Division means splitting a number into equal parts.");
    explanation.push("We divide the first number by the second.");
  } else {
    explanation.push("We calculate the given expression.");
  }

  explanation.push("The final answer is " + answer + ".");

  return explanation;
}

function CalculatorButton({ label, type, onPress }: ButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;

  function pressIn() {
    Animated.spring(scale, {
      toValue: 0.94,
      useNativeDriver: true,
    }).start();
  }

  function pressOut() {
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        android_ripple={{ color: "#48536A" }}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
          type === "operator" && styles.operatorButton,
          type === "action" && styles.actionButton,
          type === "equal" && styles.equalButton,
        ]}
      >
        <Text
          style={[
            styles.buttonText,
            type === "operator" && styles.operatorText,
            type === "action" && styles.actionText,
            type === "equal" && styles.equalText,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export default function App() {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState("0");
  const [steps, setSteps] = useState<string[]>([]);
  const [showExplanation, setShowExplanation] = useState(false);

  const slide = useRef(new Animated.Value(450)).current;

  useEffect(() => {
    if (showExplanation) {
      slide.setValue(450);

      Animated.spring(slide, {
        toValue: 0,
        friction: 9,
        tension: 55,
        useNativeDriver: true,
      }).start();
    }
  }, [showExplanation]);

  function handlePress(value: string) {
    if (value === "AC") {
      setText("");
      setAnswer("0");
      setSteps([]);
      setShowExplanation(false);
    } else if (value === "DEL") {
      setText((oldText) => oldText.slice(0, -1));
    } else if (value === "=") {
      if (text === "") {
        return;
      }

      let result = calculate(text);

      setAnswer(result);
      setSteps(explainCalculation(text, result));
    } else {
      setText((oldText) => oldText + value);
    }
  }

  function getButtonType(value: string) {
    if (value === "=") {
      return "equal";
    }

    if (["+", "-", "*", "/", "^", "%"].includes(value)) {
      return "operator";
    }

    if (value === "AC" || value === "DEL") {
      return "action";
    }

    return "";
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.calculator}>
        <View style={styles.header}>
          <Text style={styles.logo}>CALCULATOR</Text>
          <Text style={styles.subtitle}>SMART CALCULATOR</Text>
        </View>

        <View style={styles.display}>
          <Text style={styles.expression} numberOfLines={2}>
            {text || "0"}
          </Text>

          <Text style={styles.answer} numberOfLines={1}>
            {answer}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.explainButton,
            pressed && styles.explainPressed,
          ]}
          onPress={() => {
            if (steps.length > 0) {
              setShowExplanation(true);
            }
          }}
        >
          <Text style={styles.explainIcon}>✦</Text>
          <Text style={styles.explainText}>EXPLAIN</Text>
          <Text style={styles.explainArrow}>→</Text>
        </Pressable>

        <View style={styles.keypad}>
          {buttons.map((row, index) => (
            <View style={styles.row} key={index}>
              {row.map((item) => (
                <CalculatorButton
                  key={item}
                  label={item}
                  type={getButtonType(item)}
                  onPress={() => handlePress(item)}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      <Modal
        visible={showExplanation}
        transparent
        animationType="none"
        onRequestClose={() => setShowExplanation(false)}
      >
        <View style={styles.modalBackground}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowExplanation(false)}
          />

          <Animated.View
            style={[styles.sidePanel, { transform: [{ translateX: slide }] }]}
          >
            <View style={styles.panelHeader}>
              <View>
                <Text style={styles.panelEyebrow}>EXPLANATION</Text>
                <Text style={styles.panelTitle}>Let's understand it.</Text>
              </View>

              <Pressable
                style={styles.closeButton}
                onPress={() => setShowExplanation(false)}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <View style={styles.panelDivider} />

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.sectionLabel}>YOUR CALCULATION</Text>
              <Text style={styles.panelExpression}>{text || "0"}</Text>

              <Text style={styles.sectionLabel}>STEP-BY-STEP EXPLANATION</Text>

              {steps.map((step, index) => (
                <View style={styles.stepRow} key={index}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>

                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}

              <View style={styles.resultCard}>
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

  logo: {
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

  explainButton: {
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

  button: {
    height: 58,
    borderRadius: 16,
    backgroundColor: "#1A2436",
    borderWidth: 1,
    borderColor: "#35435A",
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 3 },
  },

  buttonPressed: {
    backgroundColor: "#39465D",
    borderColor: "#8494B0",
    elevation: 0,
  },

  buttonText: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "600",
  },

  operatorButton: {
    backgroundColor: "#25213E",
    borderColor: "#514477",
  },

  operatorText: {
    color: "#BCA7FF",
  },

  actionButton: {
    backgroundColor: "#303044",
    borderColor: "#55556E",
  },

  actionText: {
    color: "#F0A5B5",
    fontSize: 16,
  },

  equalButton: {
    backgroundColor: "#8057E8",
    borderColor: "#A98AFF",
    elevation: 6,
    shadowColor: "#8057E8",
    shadowOpacity: 0.4,
    shadowRadius: 7,
  },

  equalText: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "800",
  },

  modalBackground: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.65)",
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },

  sidePanel: {
    width: "88%",
    maxWidth: 380,
    height: "100%",
    backgroundColor: "#111827",
    borderLeftWidth: 1,
    borderLeftColor: "#55418C",
    padding: 24,
    paddingTop: 55,
    shadowColor: "#8063E9",
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 15,
  },

  panelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  panelEyebrow: {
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

  closeButton: {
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
    fontWeight: "400",
  },

  panelDivider: {
    height: 1,
    backgroundColor: "#29354A",
    marginVertical: 22,
  },

  sectionLabel: {
    color: "#8492A8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: 20,
    marginBottom: 12,
  },

  panelExpression: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "700",
  },

  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
    gap: 13,
  },

  stepNumber: {
    width: 27,
    height: 27,
    borderRadius: 9,
    backgroundColor: "#30264F",
    justifyContent: "center",
    alignItems: "center",
  },

  stepNumberText: {
    color: "#C4B5FD",
    fontWeight: "800",
  },

  stepText: {
    flex: 1,
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 23,
  },

  resultCard: {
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
