// Ready-made projects: a circuit plus a sketch, each one step towards a robot.
import { BLINK_CIRCUIT, type Circuit, type Part, type PinRef, type Wire } from './model'

export type Example = { id: string; title: string; blurb: string; circuit: Circuit; code: string }

const uno: Part = { id: 'uno', type: 'uno', x: 40, y: 230, attrs: {} }
const w = (a: string, b: string, points: [number, number][] = []): Omit<Wire, 'id'> => {
  const ref = (s: string): PinRef => ({ part: s.slice(0, s.indexOf('.')), pin: s.slice(s.indexOf('.') + 1) })
  return { a: ref(a), b: ref(b), points }
}
const circuit = (parts: Part[], wires: Omit<Wire, 'id'>[]): Circuit => ({
  parts: [uno, ...parts],
  wires: wires.map((x, i) => ({ id: `w${i + 1}`, ...x })),
})

export const BLINK_CODE = `// Blink: the LED on pin 13 turns on for half a second, then off.
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("Hello from Adem Circuit");
}

void loop() {
  digitalWrite(13, HIGH);
  Serial.println("on");
  delay(500);
  digitalWrite(13, LOW);
  Serial.println("off");
  delay(500);
}
`

export const EXAMPLES: Example[] = [
  {
    id: 'blink',
    title: 'Blink an LED',
    blurb: 'The first sketch everyone writes. Pin 13 through a resistor.',
    circuit: { parts: BLINK_CIRCUIT.parts.map((p) => (p.id === 'uno' ? uno : p)), wires: BLINK_CIRCUIT.wires },
    code: BLINK_CODE,
  },
  {
    id: 'button',
    title: 'Button and light',
    blurb: 'Hold the button and the LED turns on. The pin uses its own pull-up.',
    circuit: circuit(
      [
        { id: 'button1', type: 'button', x: 300, y: 70, attrs: { color: 'red' } },
        { id: 'r1', type: 'resistor', x: 420, y: 110, attrs: { value: 220 } },
        { id: 'led1', type: 'led', x: 520, y: 40, attrs: { color: 'green' } },
      ],
      [
        w('uno.2', 'button1.1.r'),
        w('button1.2.l', 'uno.GND.1'),
        w('uno.13', 'r1.1'),
        w('r1.2', 'led1.A'),
        w('led1.C', 'uno.GND.1'),
      ],
    ),
    code: `// Hold the button: the LED turns on.
// INPUT_PULLUP keeps pin 2 HIGH until the button connects it to GND.
const int BUTTON = 2;
const int LED = 13;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Ready: hold the button");
}

void loop() {
  bool pressed = digitalRead(BUTTON) == LOW;
  digitalWrite(LED, pressed ? HIGH : LOW);

  static bool was = false;
  if (pressed != was) {
    Serial.println(pressed ? "pressed" : "released");
    was = pressed;
  }
  delay(10);
}
`,
  },
  {
    id: 'servo-sweep',
    title: 'Servo sweep',
    blurb: 'A servo swings from 0° to 180° and back, like a robot head scanning.',
    circuit: circuit(
      [{ id: 'servo1', type: 'servo', x: 380, y: 30, attrs: {} }],
      [w('servo1.GND', 'uno.GND.1'), w('servo1.V+', 'uno.5V'), w('servo1.PWM', 'uno.9')],
    ),
    code: `// Servo sweep: open the Plotter tab to watch the angle.
#include <Servo.h>

Servo head;

void setup() {
  head.attach(9);
  Serial.begin(9600);
}

void loop() {
  for (int angle = 0; angle <= 180; angle += 2) {
    head.write(angle);
    Serial.println(angle);
    delay(15);
  }
  for (int angle = 180; angle >= 0; angle -= 2) {
    head.write(angle);
    Serial.println(angle);
    delay(15);
  }
}
`,
  },
  {
    id: 'knob-servo',
    title: 'Knob steers a servo',
    blurb: 'Turn the knob and the servo follows: one joint of a robot arm.',
    circuit: circuit(
      [
        { id: 'pot1', type: 'pot', x: 330, y: 40, attrs: { value: 512 } },
        { id: 'servo1', type: 'servo', x: 480, y: 30, attrs: {} },
      ],
      [
        w('pot1.GND', 'uno.GND.2'), w('pot1.VCC', 'uno.5V'), w('pot1.SIG', 'uno.A0'),
        w('servo1.GND', 'uno.GND.1'), w('servo1.V+', 'uno.5V'), w('servo1.PWM', 'uno.9'),
      ],
    ),
    code: `// Turn the knob (drag it, or use the slider in its panel): the servo follows.
#include <Servo.h>

Servo joint;

void setup() {
  joint.attach(9);
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0);              // 0 to 1023
  int angle = map(knob, 0, 1023, 0, 180); // 0 to 180 degrees
  joint.write(angle);
  Serial.println(angle);
  delay(20);
}
`,
  },
  {
    id: 'obstacle-alarm',
    title: 'Obstacle alarm',
    blurb: 'The distance sensor beeps faster as something gets closer, like a parking sensor.',
    circuit: circuit(
      [
        { id: 'sonar1', type: 'sonar', x: 300, y: 20, attrs: { cm: 60 } },
        { id: 'buzzer1', type: 'buzzer', x: 560, y: 50, attrs: {} },
      ],
      [
        w('sonar1.VCC', 'uno.5V'), w('sonar1.GND', 'uno.GND.2'),
        w('sonar1.TRIG', 'uno.7'), w('sonar1.ECHO', 'uno.6'),
        w('buzzer1.2', 'uno.8'), w('buzzer1.1', 'uno.GND.1'),
      ],
    ),
    code: `// Obstacle alarm. Move the distance slider in the sensor's panel.
// Under 100 cm it beeps, and the beeps speed up as the obstacle gets closer.
const int TRIG = 7;
const int ECHO = 6;
const int BUZZER = 8;

long readCm() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECHO, HIGH, 30000);
  return us / 58;
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  long cm = readCm();
  Serial.println(cm);
  if (cm > 0 && cm < 100) {
    tone(BUZZER, 880, 60);
    delay(map(cm, 2, 100, 80, 600));
  } else {
    delay(200);
  }
}
`,
  },
  {
    id: 'lcd-distance',
    title: 'Distance on a screen',
    blurb: 'The sensor reading shows on a 16×2 LCD, the display most robots start with.',
    circuit: circuit(
      [
        { id: 'sonar1', type: 'sonar', x: 300, y: 20, attrs: { cm: 42 } },
        { id: 'lcd1', type: 'lcd', x: 560, y: 30, attrs: { address: 0x27 } },
      ],
      [
        w('sonar1.VCC', 'uno.5V'), w('sonar1.GND', 'uno.GND.2'),
        w('sonar1.TRIG', 'uno.7'), w('sonar1.ECHO', 'uno.6'),
        w('lcd1.GND', 'uno.GND.1'), w('lcd1.VCC', 'uno.5V'), w('lcd1.SDA', 'uno.A4'), w('lcd1.SCL', 'uno.A5'),
      ],
    ),
    code: `// The distance, on an I2C LCD. SDA goes to A4, SCL to A5.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
const int TRIG = 7;
const int ECHO = 6;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  lcd.init();
  lcd.backlight();
  lcd.print("Distance");
}

void loop() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long cm = (pulseIn(ECHO, HIGH, 30000) + 29) / 58;  // rounded to the nearest cm

  lcd.setCursor(0, 1);
  lcd.print(cm);
  lcd.print(" cm      ");
  delay(200);
}
`,
  },
  {
    id: 'motor-knob',
    title: 'Motor speed and direction',
    blurb: 'The knob drives a wheel motor: middle is stop, left is reverse, right is forward.',
    circuit: circuit(
      [
        { id: 'pot1', type: 'pot', x: 320, y: 40, attrs: { value: 820 } },
        { id: 'motor1', type: 'motor', x: 470, y: 30, attrs: {} },
      ],
      [
        w('pot1.GND', 'uno.GND.2'), w('pot1.VCC', 'uno.5V'), w('pot1.SIG', 'uno.A0'),
        w('motor1.IN1', 'uno.4'), w('motor1.IN2', 'uno.7'), w('motor1.EN', 'uno.5'), w('motor1.GND', 'uno.GND.1'),
      ],
    ),
    code: `// One wheel of a robot car. The knob sets speed and direction.
const int IN1 = 4;
const int IN2 = 7;
const int EN = 5;   // a PWM pin: analogWrite sets the speed

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int knob = analogRead(A0) - 512;        // -512 to 511
  int speed = map(abs(knob), 0, 512, 0, 255);
  if (abs(knob) < 30) speed = 0;          // a small dead zone in the middle

  digitalWrite(IN1, knob > 0 ? HIGH : LOW);
  digitalWrite(IN2, knob < 0 ? HIGH : LOW);
  analogWrite(EN, speed);

  Serial.println(knob > 0 ? speed : -speed);
  delay(50);
}
`,
  },
  {
    id: 'rgb',
    title: 'Colour-changing light',
    blurb: 'An RGB LED fades through every colour. Robots use this for their status light.',
    circuit: circuit(
      [{ id: 'rgb1', type: 'rgb', x: 420, y: 60, attrs: {} }],
      [w('rgb1.R', 'uno.9'), w('rgb1.G', 'uno.10'), w('rgb1.B', 'uno.11'), w('rgb1.COM', 'uno.GND.1')],
    ),
    code: `// Fade through the colour wheel. The Plotter shows red, green and blue.
const int R = 9, G = 10, B = 11;

void setColour(int r, int g, int b) {
  analogWrite(R, r);
  analogWrite(G, g);
  analogWrite(B, b);
  Serial.print("red:");   Serial.print(r);
  Serial.print(",green:"); Serial.print(g);
  Serial.print(",blue:");  Serial.println(b);
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < 255; i += 3) { setColour(255 - i, i, 0); delay(20); }
  for (int i = 0; i < 255; i += 3) { setColour(0, 255 - i, i); delay(20); }
  for (int i = 0; i < 255; i += 3) { setColour(i, 0, 255 - i); delay(20); }
}
`,
  },
]
