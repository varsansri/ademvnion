"""Batch 2 of the Arduino guides (14 Dec 2026): parts added to the simulator for them.
Same record shape as guides.py; guides.py adds these to GUIDES."""


def batch2(circuit, part):
    return [
        # ------------------------------------------------------------------
        {
            'slug': 'stepper-motor',
            'title': 'Arduino Stepper Motor (28BYJ-48 + ULN2003): Wiring and Code, Free Simulator',
            'h1': 'Arduino stepper motor (28BYJ-48 + ULN2003)',
            'short': 'Stepper motor 28BYJ-48',
            'description': 'Wire a 28BYJ-48 stepper motor and ULN2003 driver to an Arduino, turn it an exact number of steps with the Stepper library, and try it free in a browser simulator.',
            'lede': 'A stepper motor turns in exact steps instead of spinning freely, so you can say "turn a quarter turn" and it does. The cheap 28BYJ-48 with its ULN2003 board takes 2048 steps for one full turn.',
            'parts': ['Arduino Uno', '28BYJ-48 stepper motor', 'ULN2003 driver board', '5 V supply for the motor'],
            'wiring': [('IN1', 'pin 8', 'coil 1'), ('IN2', 'pin 9', 'coil 2'), ('IN3', 'pin 10', 'coil 3'), ('IN4', 'pin 11', 'coil 4'),
                       ('+ (5–12 V)', '5V', 'motor power; a separate supply on real hardware'), ('−', 'GND', 'ground, shared with the Arduino')],
            'circuit': circuit([part('stepper1', 'stepper', 360, 20)],
                               [('stepper1.IN1', 'uno.8'), ('stepper1.IN2', 'uno.9'), ('stepper1.IN3', 'uno.10'), ('stepper1.IN4', 'uno.11'),
                                ('stepper1.VCC', 'uno.5V'), ('stepper1.GND', 'uno.GND.2')]),
            'code': '''// A 28BYJ-48 stepper on a ULN2003 board: one turn forward, half a turn back.
#include <Stepper.h>

const int STEPS_PER_TURN = 2048;  // 28BYJ-48, full steps

// Note the pin order: IN1, IN3, IN2, IN4. That is what makes it turn smoothly.
Stepper motor(STEPS_PER_TURN, 8, 10, 9, 11);

void setup() {
  motor.setSpeed(12);   // turns per minute; about 15 is the most this motor manages
  Serial.begin(9600);
}

void loop() {
  Serial.println("one turn forward");
  motor.step(STEPS_PER_TURN);
  delay(500);

  Serial.println("half a turn back");
  motor.step(-STEPS_PER_TURN / 2);
  delay(500);
}
''',
            'how': [
                'The motor has four coils. Switching them on in turn pulls the shaft round one small step at a time; the ULN2003 board does the heavy switching for the Arduino pins.',
                '<code>Stepper motor(2048, 8, 10, 9, 11)</code> sets how many steps make one turn and which pins drive the coils, in the order the library needs: IN1, IN3, IN2, IN4.',
                '<code>motor.step(n)</code> turns n steps and waits until it is done; a negative number turns the other way. 512 steps is a quarter turn, 90°.',
                '<code>setSpeed(rpm)</code> sets turns per minute. The 28BYJ-48 is geared down a lot, so it is slow but strong; above about 15 rpm it starts skipping steps.',
            ],
            'try': [
                'Change <code>motor.step(STEPS_PER_TURN)</code> to <code>motor.step(512)</code> and watch the angle under the motor stop at 90°.',
                'Steer it with a knob: read a <a href="/arduino-simulator/potentiometer/">potentiometer</a> and step towards its position.',
                'Stop it when something comes close with the <a href="/arduino-simulator/ultrasonic-sensor/">ultrasonic sensor guide</a>.',
            ],
            'problems': [
                '<strong>It buzzes but does not turn:</strong> the pin order is wrong. In the code it must be IN1, IN3, IN2, IN4 (8, 10, 9, 11 here).',
                '<strong>It turns, then skips or stalls:</strong> too fast. Lower <code>setSpeed</code> to 10–12.',
                '<strong>The Arduino resets:</strong> the motor draws up to 240 mA. Power the ULN2003 from its own 5 V supply and join the grounds.',
                '<strong>Nothing else runs while it moves:</strong> <code>step()</code> waits until it is done. Step one at a time inside <code>loop()</code>, or use the AccelStepper library.',
            ],
            'questions': [
                ('How many steps per revolution is a 28BYJ-48?',
                 'About 2048 full steps per turn of the output shaft (32 steps of the motor times a gearbox of about 64:1). In half-step mode it is 4096. Use 2048 with the standard Stepper library.'),
                ('Why does my 28BYJ-48 vibrate but not turn?',
                 'The coil order is wrong. With the Arduino Stepper library the pins must be given as IN1, IN3, IN2, IN4, for example Stepper motor(2048, 8, 10, 9, 11) when IN1-IN4 are on pins 8-11.'),
                ('Can I power a stepper motor from the Arduino 5V pin?',
                 'A single 28BYJ-48 often works for testing, but it draws up to about 240 mA and can reset the board. For anything lasting, power the ULN2003 board from a separate 5 V supply and connect its ground to the Arduino GND.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'dht11-dht22-temperature-sensor',
            'title': 'Arduino Temperature Sensor DHT11 / DHT22: Wiring, Code and a Free Simulator',
            'h1': 'Arduino temperature and humidity sensor (DHT11 / DHT22)',
            'short': 'Temperature sensor DHT11 / DHT22',
            'description': 'Wire a DHT11 or DHT22 temperature and humidity sensor to an Arduino, read it with the DHT sensor library, and test it free in a browser simulator with adjustable readings.',
            'lede': 'The DHT11 and DHT22 measure temperature and humidity and send both over a single data wire. The DHT sensor library does the timing for you: two lines read the room.',
            'parts': ['Arduino Uno', 'DHT22 or DHT11 sensor', '10 kΩ pull-up resistor (bare sensors only; modules have one)'],
            'wiring': [('VCC (+)', '5V', 'power'), ('DATA (out)', 'pin 2', 'the one-wire data line'), ('GND (−)', 'GND', 'ground')],
            'circuit': circuit([part('dht1', 'dht', 380, 20, model='DHT22', temp=24, hum=45)],
                               [('dht1.VCC', 'uno.5V'), ('dht1.GND', 'uno.GND.2'), ('dht1.SDA', 'uno.2')]),
            'code': '''// DHT22 (or DHT11) on pin 2. Change the temperature and humidity
// in the sensor's panel while it runs; open the Plotter to graph them.
#include <DHT.h>

#define DHTPIN 2
#define DHTTYPE DHT22   // change to DHT11 for the blue sensor

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(9600);
  dht.begin();
}

void loop() {
  delay(2000);  // the DHT22 gives a new reading every 2 s (DHT11: 1 s)

  float humidity = dht.readHumidity();
  float tempC = dht.readTemperature();       // Celsius
  float tempF = dht.readTemperature(true);   // Fahrenheit

  if (isnan(humidity) || isnan(tempC)) {
    Serial.println("Could not read the sensor");
    return;
  }
  Serial.print("temp_c:");
  Serial.print(tempC, 1);
  Serial.print(",temp_f:");
  Serial.print(tempF, 1);
  Serial.print(",humidity:");
  Serial.println(humidity, 1);
}
''',
            'how': [
                'The Arduino pulls the data line LOW to ask for a reading; the sensor answers with 40 bits where the length of each HIGH pulse means 0 or 1. The library times all of this.',
                '<code>readTemperature()</code> gives °C, <code>readTemperature(true)</code> gives °F, <code>readHumidity()</code> gives relative humidity in %.',
                'A failed read returns <code>NaN</code> (not a number). <code>isnan()</code> catches it so you never print garbage.',
                'The DHT22 (white) reads −40 to 80 °C to ±0.5 °C; the DHT11 (blue) reads 0 to 50 °C to ±2 °C and whole numbers of humidity. Only <code>DHTTYPE</code> changes in the code.',
            ],
            'try': [
                'Click the sensor and drag the temperature slider: the next reading follows.',
                'Switch the sensor to DHT11 in its panel, change <code>DHTTYPE</code> to <code>DHT11</code> and run again.',
                'Show the reading on a screen with the <a href="/arduino-simulator/oled-display/">OLED guide</a> or the <a href="/arduino-simulator/lcd-i2c/">LCD guide</a>.',
                'Turn on a fan above 28 °C with the <a href="/arduino-simulator/dc-motor-l298n/">DC motor guide</a>.',
            ],
            'problems': [
                '<strong>"Could not read the sensor" every time:</strong> wrong pin, wrong <code>DHTTYPE</code>, or a bare sensor without its 10 kΩ pull-up between DATA and VCC.',
                '<strong>Occasional NaN:</strong> reading faster than every 2 s (DHT22) or 1 s (DHT11). Keep the delay.',
                '<strong>Reads a few degrees high:</strong> the sensor is warmed by the board or a regulator. Move it away on longer wires.',
                '<strong>"DHT.h: No such file":</strong> install "DHT sensor library" by Adafruit (it also needs "Adafruit Unified Sensor"). In the simulator both are already there.',
            ],
            'questions': [
                ('What is the difference between the DHT11 and DHT22?',
                 'The DHT22 is more accurate (±0.5 °C, 2-5% humidity) and covers -40 to 80 °C; the DHT11 covers 0 to 50 °C at ±2 °C and is cheaper. Both use the same wiring and library: only the DHTTYPE line in the code changes.'),
                ('Why does my DHT11 return NaN?',
                 'Usually the wrong pin or sensor type in the code, a missing 10 kΩ pull-up resistor on a bare sensor, or reading too often. Wait at least 1 s between DHT11 readings and 2 s for a DHT22.'),
                ('Which library do I need for a DHT sensor on Arduino?',
                 'The "DHT sensor library" by Adafruit, which also installs "Adafruit Unified Sensor". Include DHT.h, create DHT dht(pin, DHT22), call dht.begin() in setup, then dht.readTemperature() and dht.readHumidity().'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'joystick',
            'title': 'Arduino Joystick Module: Wiring, analogRead Code and a Free Simulator',
            'h1': 'Arduino joystick module',
            'short': 'Joystick module',
            'description': 'Wire a 2-axis joystick module to an Arduino, read X and Y with analogRead and the push button with INPUT_PULLUP, and try it free in a browser simulator.',
            'lede': 'A thumb joystick is two knobs and a button in one: tilt it left and right and one voltage changes, up and down and the other does, press it and a switch closes. Two analogRead() calls and one digitalRead() read all of it.',
            'parts': ['Arduino Uno', 'Joystick module (KY-023 or similar)'],
            'wiring': [('VCC (+5V)', '5V', 'power'), ('GND', 'GND', 'ground'), ('HORZ (VRx)', 'A0', 'left / right'),
                       ('VERT (VRy)', 'A1', 'up / down'), ('SEL (SW)', 'pin 2', 'the press, with INPUT_PULLUP')],
            'circuit': circuit([part('joystick1', 'joystick', 400, 10)],
                               [('joystick1.VCC', 'uno.5V'), ('joystick1.GND', 'uno.GND.2'), ('joystick1.HORZ', 'uno.A0'),
                                ('joystick1.VERT', 'uno.A1'), ('joystick1.SEL', 'uno.2')]),
            'code': '''// Joystick: X on A0, Y on A1, the press on pin 2.
// Drag the stick (or click it and use the arrow keys) and open the Plotter.
const int X_PIN = A0;
const int Y_PIN = A1;
const int BUTTON = 2;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);  // the press connects SEL to GND
  Serial.begin(9600);
}

void loop() {
  int x = analogRead(X_PIN);      // about 512 in the middle
  int y = analogRead(Y_PIN);
  bool pressed = digitalRead(BUTTON) == LOW;

  // -100 (full left/down) to 100 (full right/up), with a small dead zone.
  int dx = map(x, 0, 1023, -100, 100);
  int dy = map(y, 0, 1023, -100, 100);
  if (abs(dx) < 8) dx = 0;
  if (abs(dy) < 8) dy = 0;

  Serial.print("x:");
  Serial.print(dx);
  Serial.print(",y:");
  Serial.print(dy);
  Serial.print(",pressed:");
  Serial.println(pressed ? 100 : 0);
  delay(50);
}
''',
            'how': [
                'Each axis is a potentiometer between 5 V and GND, so <code>analogRead</code> gives 0 to 1023 with about 512 when the stick is centred.',
                '<code>map()</code> turns that into −100 to 100, which is easier to use for speed or steering.',
                'Real sticks rarely rest exactly at 512. The dead zone (ignore anything within ±8) stops a centred stick from creeping.',
                'The button pulls SEL to GND when you press the stick down, so it reads LOW with <code>INPUT_PULLUP</code>, exactly like a <a href="/arduino-simulator/push-button/">push button</a>.',
            ],
            'try': [
                'Drag the stick in the simulator, or click it and use the arrow keys; Space presses it.',
                'Steer a servo: <code>servo.write(map(x, 0, 1023, 0, 180))</code> with the <a href="/arduino-simulator/servo-motor/">servo guide</a>.',
                'Drive a motor forward and back with the Y axis and the <a href="/arduino-simulator/dc-motor-l298n/">DC motor guide</a>.',
            ],
            'problems': [
                '<strong>The button reads random values:</strong> missing <code>INPUT_PULLUP</code>; the SW pin has no pull-up of its own on most modules.',
                '<strong>X and Y seem swapped or reversed:</strong> modules differ in which way is "up". Swap the pins or use <code>1023 - x</code>.',
                '<strong>Centre is not 512:</strong> normal. Read the centre once in <code>setup()</code> and subtract it.',
            ],
            'questions': [
                ('How do I connect a joystick module to an Arduino?',
                 'VCC to 5V, GND to GND, VRx (horizontal) to A0, VRy (vertical) to A1, and SW (the press) to a digital pin set to INPUT_PULLUP. Read the axes with analogRead and the press with digitalRead.'),
                ('What values does an Arduino joystick give?',
                 'Each axis reads 0 to 1023 with analogRead, around 512 when centred. The button reads HIGH when released and LOW when pressed, if the pin uses INPUT_PULLUP.'),
                ('Why does my joystick button not work?',
                 'Most joystick modules have no pull-up resistor on the SW pin, so it floats. Use pinMode(pin, INPUT_PULLUP), and treat LOW as pressed.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'keypad',
            'title': 'Arduino 4x4 Keypad: Wiring, Keypad Library Code and a Password Lock',
            'h1': 'Arduino 4×4 keypad',
            'short': 'Keypad 4×4',
            'description': 'Wire a 4x4 membrane keypad to an Arduino, read keys with the Keypad library, and build a simple code lock. Free simulator included: click the keys to try it.',
            'lede': 'A 4×4 keypad is 16 buttons on 8 wires: 4 rows and 4 columns. The Keypad library scans them for you and hands back the key that was pressed, so a code lock takes a few lines.',
            'parts': ['Arduino Uno', '4×4 membrane keypad'],
            'wiring': [('R1–R4 (rows)', 'pins 9, 8, 7, 6', 'read'), ('C1–C4 (columns)', 'pins 5, 4, 3, 2', 'scanned one at a time')],
            'circuit': circuit([part('keypad1', 'keypad', 420, -150)],
                               [('keypad1.R1', 'uno.9'), ('keypad1.R2', 'uno.8'), ('keypad1.R3', 'uno.7'), ('keypad1.R4', 'uno.6'),
                                ('keypad1.C1', 'uno.5'), ('keypad1.C2', 'uno.4'), ('keypad1.C3', 'uno.3'), ('keypad1.C4', 'uno.2')]),
            'code': '''// 4x4 keypad code lock. Click the keys: type 1234 then #.
// * clears. The L LED on pin 13 shows locked or open.
#include <Keypad.h>

const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1', '2', '3', 'A'},
  {'4', '5', '6', 'B'},
  {'7', '8', '9', 'C'},
  {'*', '0', '#', 'D'}
};
byte rowPins[ROWS] = {9, 8, 7, 6};  // R1-R4
byte colPins[COLS] = {5, 4, 3, 2};  // C1-C4

Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);

const char SECRET[] = "1234";
char entered[9];
byte length = 0;

void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("Type the code, then #");
}

void loop() {
  char key = keypad.getKey();   // 0 when nothing new was pressed
  if (!key) return;

  if (key == '#') {
    entered[length] = 0;
    bool right = strcmp(entered, SECRET) == 0;
    Serial.println();
    Serial.println(right ? "Open" : "Wrong code");
    digitalWrite(13, right ? HIGH : LOW);
    length = 0;
  } else if (key == '*') {
    length = 0;
    Serial.println();
    Serial.println("Cleared");
  } else if (length < 8) {
    entered[length++] = key;
    Serial.print('*');            // don't show the code itself
  }
}
''',
            'how': [
                'Every key sits where a row wire crosses a column wire. Pressing it joins that row to that column.',
                'The library sets one column LOW at a time and reads the four rows (which have pull-ups); the row that reads LOW, under the column that is LOW, is the key.',
                '<code>getKey()</code> returns a key once per press, already debounced, and 0 otherwise, so <code>loop()</code> never waits.',
                'The code is kept as characters in a small array and compared with <code>strcmp</code>, which is lighter on the Uno\'s 2 KB of memory than the String class.',
            ],
            'try': [
                'Click 1, 2, 3, 4 and # on the keypad in the simulator and watch the L LED come on.',
                'Change <code>SECRET</code> to your own code.',
                'Move a <a href="/arduino-simulator/servo-motor/">servo</a> to 90° on the right code: a door latch.',
                'Show the typed digits on the <a href="/arduino-simulator/oled-display/">OLED</a> or <a href="/arduino-simulator/lcd-i2c/">LCD</a>.',
            ],
            'problems': [
                '<strong>Wrong keys come out:</strong> rows and columns are swapped, or the pin lists are in the wrong order. Pin 1 of the ribbon is usually R1.',
                '<strong>A whole row or column never works:</strong> one of the 8 wires is loose.',
                '<strong>"Keypad.h: No such file":</strong> install the "Keypad" library by Mark Stanley and Alexander Brevig. In the simulator it is already installed.',
            ],
            'questions': [
                ('How do I connect a 4x4 keypad to an Arduino?',
                 'The 8 wires go to 8 digital pins: the first 4 are the rows (R1-R4), the last 4 the columns (C1-C4). List them in rowPins and colPins in the same order and pass them to the Keypad library.'),
                ('Does a membrane keypad need resistors?',
                 'No. The Keypad library turns on the Arduino\'s internal pull-up resistors on the row pins, so the keypad wires go straight to the pins.'),
                ('How do I make a password lock with a keypad on Arduino?',
                 'Collect key presses into a small buffer, and when # is pressed compare it with the stored code using strcmp. On a match, move a servo or switch a relay; * clears the entry.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': '7-segment-display',
            'title': 'Arduino 7 Segment Display: Wiring and Code to Count 0-9 (Free Simulator)',
            'h1': 'Arduino 7-segment display',
            'short': '7-segment display',
            'description': 'Wire a single-digit 7-segment display to an Arduino, light the segments that make each digit, and count from 0 to 9. Common cathode and common anode explained, with a free simulator.',
            'lede': 'A 7-segment display is eight LEDs in the shape of a digit: segments a to g and a dot. Light the right ones and you get any number from 0 to 9. A table of ten bytes holds which segments each digit needs.',
            'parts': ['Arduino Uno', 'Single-digit 7-segment display (common cathode)', '8 × 220 Ω resistors on real hardware'],
            'wiring': [('Segments a–g', 'pins 2–8', 'through a 220 Ω resistor each'), ('DP (dot)', 'pin 9', ''), ('COM', 'GND', 'common cathode; 5V for common anode')],
            'circuit': circuit([part('segment1', 'segment', 430, 40, common='cathode', color='red')],
                               [(f'segment1.{s}', f'uno.{2 + i}') for i, s in enumerate(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'DP'])]
                               + [('segment1.COM.1', 'uno.GND.1')]),
            'code': '''// Count 0-9 on a common-cathode 7-segment display, one digit a second.
// Segments a-g on pins 2-8, the dot on pin 9.
const int FIRST_PIN = 2;

// One byte per digit: bit 0 = segment a ... bit 6 = segment g.
const byte DIGITS[10] = {
  0b0111111,  // 0
  0b0000110,  // 1
  0b1011011,  // 2
  0b1001111,  // 3
  0b1100110,  // 4
  0b1101101,  // 5
  0b1111101,  // 6
  0b0000111,  // 7
  0b1111111,  // 8
  0b1101111   // 9
};

void show(int digit, bool dot) {
  for (int s = 0; s < 7; s++) {
    digitalWrite(FIRST_PIN + s, bitRead(DIGITS[digit], s));
  }
  digitalWrite(FIRST_PIN + 7, dot);
}

void setup() {
  for (int p = FIRST_PIN; p < FIRST_PIN + 8; p++) pinMode(p, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int n = 0; n <= 9; n++) {
    show(n, n % 2);   // the dot lights on odd numbers
    Serial.println(n);
    delay(1000);
  }
}
''',
            'how': [
                'Segments are named a (top) clockwise to f (top left), g is the middle bar and DP the dot. Each one is an LED with its own pin.',
                'Each digit is a byte in <code>DIGITS</code>; <code>bitRead(byte, s)</code> says whether segment s is on. 3 is <code>0b1001111</code>: a, b, c, d and g.',
                'In a <strong>common cathode</strong> display all the LEDs share GND, so HIGH lights a segment. In a <strong>common anode</strong> one they share 5V and LOW lights it: write <code>!bitRead(...)</code> instead.',
                'Each segment needs its own resistor on real hardware. One resistor on COM makes the 8 look dimmer than the 1.',
            ],
            'try': [
                'Show your own letters: <code>0b1110111</code> is A, <code>0b1111100</code> is b.',
                'Count button presses with the <a href="/arduino-simulator/push-button/">push button guide</a> and show the count.',
                'Switch the display to common anode in its panel, wire COM to 5V and invert the writes.',
            ],
            'problems': [
                '<strong>Everything is lit except the digit you want:</strong> it is common anode. Connect COM to 5V and write the inverse.',
                '<strong>Wrong shapes:</strong> the segments are on different pins than the code expects. Check a-g against the display\'s pinout.',
                '<strong>Some segments dimmer than others:</strong> resistors missing or shared. Use one 220 Ω per segment.',
            ],
            'questions': [
                ('How do I connect a 7 segment display to an Arduino?',
                 'Connect segments a-g and DP to eight digital pins, each through a 220 Ω resistor, and the common pin to GND (common cathode) or 5V (common anode). Then set the pins HIGH or LOW for each digit.'),
                ('How do I know if my 7 segment display is common anode or common cathode?',
                 'Connect the common pin to GND and touch one segment pin to 5V through a 220 Ω resistor. If it lights, it is common cathode. If not, try the common pin on 5V and the segment on GND: then it is common anode.'),
                ('What is the binary code for each digit on a 7 segment display?',
                 'With bit 0 as segment a up to bit 6 as g: 0 = 0b0111111, 1 = 0b0000110, 2 = 0b1011011, 3 = 0b1001111, 4 = 0b1100110, 5 = 0b1101101, 6 = 0b1111101, 7 = 0b0000111, 8 = 0b1111111, 9 = 0b1101111.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'pir-motion-sensor',
            'title': 'Arduino PIR Motion Sensor (HC-SR501): Wiring and Code, Free Simulator',
            'h1': 'Arduino PIR motion sensor (HC-SR501)',
            'short': 'PIR motion sensor',
            'description': 'Wire an HC-SR501 PIR motion sensor to an Arduino, detect when motion starts and stops, and switch a light. Free browser simulator: click the sensor to make motion.',
            'lede': 'A PIR sensor sees the warmth of a moving person. Its OUT pin goes HIGH when something moves and stays HIGH for a few seconds after. To the Arduino it is just a button that presses itself.',
            'parts': ['Arduino Uno', 'HC-SR501 PIR motion sensor'],
            'wiring': [('VCC', '5V', 'power'), ('OUT', 'pin 2', 'HIGH while there is motion'), ('GND', 'GND', 'ground')],
            'circuit': circuit([part('pir1', 'pir', 400, 40, hold=3)],
                               [('pir1.VCC', 'uno.5V'), ('pir1.GND', 'uno.GND.2'), ('pir1.OUT', 'uno.2')]),
            'code': '''// PIR motion sensor on pin 2. Click the sensor to make motion.
// The L LED (pin 13) stays on while the sensor sees movement.
const int PIR = 2;
const int LIGHT = 13;

bool moving = false;

void setup() {
  pinMode(PIR, INPUT);
  pinMode(LIGHT, OUTPUT);
  Serial.begin(9600);
  Serial.println("Watching");
}

void loop() {
  bool now = digitalRead(PIR) == HIGH;

  if (now && !moving) {
    Serial.println("Motion started");
    digitalWrite(LIGHT, HIGH);
  }
  if (!now && moving) {
    Serial.println("Motion ended");
    digitalWrite(LIGHT, LOW);
  }
  moving = now;
}
''',
            'how': [
                'The sensor drives OUT itself: HIGH when it sees motion, LOW otherwise. No pull-up or resistor is needed, just <code>pinMode(PIR, INPUT)</code>.',
                'OUT stays HIGH for a while after the last movement (the "time" screw on the HC-SR501, about 3 s to 5 min). In the simulator set it in the sensor\'s panel.',
                'The sketch remembers the last state in <code>moving</code> and acts only when it changes, so "Motion started" prints once, not hundreds of times.',
                'A real HC-SR501 needs about a minute after power-up to settle; it may trigger on its own during that time.',
            ],
            'try': [
                'Click the sensor several times: each click restarts the hold time.',
                'Sound an alarm with a <a href="/arduino-simulator/buzzer/">buzzer</a>: <code>tone(8, 1000)</code> on start, <code>noTone(8)</code> on end.',
                'Count how many times someone walked past and show it on the <a href="/arduino-simulator/7-segment-display/">7-segment display</a>.',
            ],
            'problems': [
                '<strong>Triggers by itself:</strong> give it a minute to settle after power-up, and keep it away from heaters, sun and air vents.',
                '<strong>Stays on far too long:</strong> turn the "time" screw anticlockwise. The jumper set to "H" (repeat) also keeps it on while motion continues.',
                '<strong>Never triggers:</strong> turn the "sensitivity" screw up, and check OUT is on the pin the code reads.',
            ],
            'questions': [
                ('How do I connect a PIR sensor to an Arduino?',
                 'VCC to 5V, GND to GND and OUT to a digital pin. Read it with digitalRead: HIGH means motion was detected recently, LOW means nothing is moving.'),
                ('Why does my PIR sensor trigger randomly?',
                 'Usually it has not settled yet (wait about a minute after power-up), or warm air, sunlight or a heater is in view. Lowering the sensitivity screw also helps.'),
                ('How long does a PIR sensor stay HIGH?',
                 'On the HC-SR501 it is set by the "time" screw, from about 3 seconds to about 5 minutes after the last motion. With the jumper on H it keeps restarting that time while motion continues.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'oled-display',
            'title': 'Arduino OLED Display (SSD1306 128x64 I2C): Wiring and Code, Free Simulator',
            'h1': 'Arduino OLED display (SSD1306, I2C)',
            'short': 'OLED display SSD1306',
            'description': 'Wire a 0.96" SSD1306 128x64 OLED to an Arduino over I2C, draw text, numbers and shapes with the Adafruit SSD1306 library, and run it free in a browser simulator.',
            'lede': 'The little 0.96″ OLED is 128 × 64 pixels you can draw anything on: text in several sizes, lines, boxes, graphs. It needs only four wires, and the Adafruit library makes it as easy as printing to Serial.',
            'parts': ['Arduino Uno', '0.96″ SSD1306 OLED, 128×64, I2C'],
            'wiring': [('GND', 'GND', 'ground'), ('VCC', '5V', 'power (most modules take 3.3–5 V)'), ('SCL', 'A5', 'I2C clock'), ('SDA', 'A4', 'I2C data')],
            'circuit': circuit([part('oled1', 'oled', 380, 40, address=0x3c)],
                               [('oled1.GND', 'uno.GND.2'), ('oled1.VIN', 'uno.5V'), ('oled1.DATA', 'uno.A4'), ('oled1.CLK', 'uno.A5')]),
            'code': '''// SSD1306 OLED, 128x64, on I2C (SDA A4, SCL A5): text, a number and a bar.
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);   // -1: no reset pin

void setup() {
  Serial.begin(9600);
  // 0x3C is the usual address; some modules use 0x3D.
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED not found");
    for (;;);
  }
  display.setTextColor(SSD1306_WHITE);
}

void loop() {
  unsigned long seconds = millis() / 1000;

  display.clearDisplay();               // clear the picture in memory

  display.setTextSize(1);               // 6x8 pixels per letter
  display.setCursor(0, 0);
  display.println("Hello, robot!");

  display.setTextSize(3);               // three times bigger
  display.setCursor(0, 18);
  display.print(seconds);
  display.print("s");

  int width = (millis() % 10000) * 124 / 10000;
  display.drawRect(0, 54, 128, 10, SSD1306_WHITE);
  display.fillRect(2, 56, width, 6, SSD1306_WHITE);

  display.display();                    // send the picture to the screen
  delay(100);
}
''',
            'how': [
                'The library keeps the whole picture in the Arduino\'s memory (1 KB). <code>clearDisplay()</code>, <code>print()</code> and <code>fillRect()</code> only change that copy.',
                '<code>display()</code> sends the picture to the screen over I2C. Nothing appears until you call it.',
                '<code>setTextSize(n)</code> scales the 6 × 8 pixel letters; <code>setCursor(x, y)</code> places them, counting pixels from the top-left corner.',
                'On an Uno SDA is A4 and SCL is A5. The address is almost always 0x3C (written 0x78 on some boards, the same address shifted by one bit).',
            ],
            'try': [
                'Draw a circle: <code>display.drawCircle(100, 30, 12, SSD1306_WHITE);</code> before <code>display()</code>.',
                'Show the <a href="/arduino-simulator/dht11-dht22-temperature-sensor/">temperature sensor</a> reading in big text.',
                'Plot a <a href="/arduino-simulator/potentiometer/">knob</a> as a moving graph: shift a 128-value array and draw a pixel per value.',
            ],
            'problems': [
                '<strong>"OLED not found":</strong> wrong address (try 0x3D), SDA and SCL swapped, or the module has no power.',
                '<strong>Nothing shows, but no error:</strong> <code>display()</code> is never called after drawing.',
                '<strong>The sketch stops at begin():</strong> not enough memory. The library needs 1 KB free for the picture; wrap long <code>Serial.print("...")</code> texts in <code>F()</code> to save RAM.',
                '<strong>"Adafruit_SSD1306.h: No such file":</strong> install "Adafruit SSD1306" and "Adafruit GFX Library". In the simulator both are installed.',
            ],
            'questions': [
                ('What is the I2C address of an SSD1306 OLED?',
                 'Usually 0x3C for 128x64 modules; some use 0x3D. The board may say 0x78 or 0x7A, which are the same addresses shifted left by one bit. Pass 0x3C to display.begin().'),
                ('Why is my OLED display blank?',
                 'Check that display.begin() returned true (right address, SDA on A4, SCL on A5, power), and that display.display() is called after drawing, since drawing only changes the copy in memory.'),
                ('Which library should I use for an SSD1306 OLED on Arduino?',
                 'Adafruit SSD1306 together with Adafruit GFX Library is the most common, with simple print and drawing functions. U8g2 is an alternative that can use less memory.'),
            ],
        },
        # ------------------------------------------------------------------
        {
            'slug': 'ldr-light-sensor',
            'title': 'Arduino LDR Light Sensor (Photoresistor): Wiring and Code, Free Simulator',
            'h1': 'Arduino LDR light sensor (photoresistor)',
            'short': 'LDR light sensor',
            'description': 'Wire an LDR (photoresistor) light sensor module to an Arduino, read the light level with analogRead, and make a night light that brightens as it gets dark. Free simulator included.',
            'lede': 'An LDR is a resistor that changes with light: low resistance in bright light, high in the dark. On a sensor module it gives a voltage you read with analogRead(), plus a digital pin that flips at a set darkness.',
            'parts': ['Arduino Uno', 'LDR light sensor module (or an LDR and a 10 kΩ resistor)', 'LED', '220 Ω resistor'],
            'wiring': [('VCC', '5V', 'power'), ('GND', 'GND', 'ground'), ('AO (analog out)', 'A0', 'higher when darker'),
                       ('Resistor → LED', 'pin 9', 'the night light, a PWM pin')],
            'circuit': circuit([part('ldr1', 'ldr', 300, 40, lux=20), part('r1', 'resistor', 560, 110, value=220), part('led1', 'led', 662, 60, color='yellow')],
                               [('ldr1.VCC', 'uno.5V'), ('ldr1.GND', 'uno.GND.2'), ('ldr1.AO', 'uno.A0'),
                                ('uno.9', 'r1.1'), ('r1.2', 'led1.A'), ('led1.C', 'uno.GND.1')]),
            'code': '''// Night light: the darker it gets, the brighter the LED on pin 9.
// Change the light level in the sensor's panel.
const int SENSOR = A0;   // module AO pin: higher reading = darker
const int LAMP = 9;      // PWM pin

void setup() {
  Serial.begin(9600);
}

void loop() {
  int reading = analogRead(SENSOR);   // 0 to 1023

  // Below 300 it is bright: lamp off. Above 900 it is dark: full on.
  int brightness = constrain(map(reading, 300, 900, 0, 255), 0, 255);
  analogWrite(LAMP, brightness);

  Serial.print("darkness:");
  Serial.print(reading);
  Serial.print(",lamp:");
  Serial.println(brightness);
  delay(100);
}
''',
            'how': [
                'The module puts the LDR and a 10 kΩ resistor in series between 5 V and GND (a voltage divider). As the LDR\'s resistance rises in the dark, the voltage on AO rises, so the reading goes up.',
                '<code>map()</code> stretches the useful part of the range (300–900) to 0–255 for <code>analogWrite</code>; <code>constrain()</code> stops it going past either end.',
                'The DO pin is the module\'s own comparator: it switches when the light crosses the level set by the little screw. Use it with <code>digitalRead</code> if you only need light or dark.',
                'Bare LDRs and some modules are wired the other way round; if your reading drops in the dark, swap 300 and 900 in the <code>map()</code>.',
            ],
            'try': [
                'Drag the light slider from 1 lux (night) to 10,000 lux (daylight) and watch the plot and the LED.',
                'Wire DO to pin 7 and print <code>digitalRead(7)</code>: it reads 1 in the dark.',
                'Make a light-following head: two LDRs and a <a href="/arduino-simulator/servo-motor/">servo</a> turning towards the brighter one.',
            ],
            'problems': [
                '<strong>The reading barely changes:</strong> with a bare LDR, the fixed resistor does not suit the light level. 10 kΩ suits a room; use 1 kΩ for bright light, 100 kΩ for dim.',
                '<strong>It works backwards:</strong> the divider is the other way round. Swap the numbers in <code>map()</code> or use <code>1023 - reading</code>.',
                '<strong>The LED flickers at the switching point:</strong> add a gap: turn on above 700, off below 600.',
            ],
            'questions': [
                ('How do I connect an LDR to an Arduino?',
                 'Put the LDR and a 10 kΩ resistor in series between 5V and GND, and connect the point between them to an analog pin such as A0. A module does this for you: VCC to 5V, GND to GND, AO to A0.'),
                ('What values does an LDR give with analogRead?',
                 'Anything from 0 to 1023 depending on the light and how it is wired. On a typical module the reading is low (100-300) in bright light and high (800+) in the dark; a bare LDR to 5V with the resistor to GND gives the opposite.'),
                ('What is the difference between AO and DO on an LDR module?',
                 'AO gives the light level as a voltage to read with analogRead. DO is a digital output from a comparator on the module that switches HIGH or LOW when the light crosses the level set by its screw.'),
            ],
        },
    ]
