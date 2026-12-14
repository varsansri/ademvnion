"""The Arduino guide pages under /arduino-simulator/<slug>/.

One record per page. build_guides.py turns each into a static page with a
"Run it" link that opens the same circuit and code in the simulator;
inside-src/make_ai.py turns each into a plain-text twin for AI tools; the
sitemap takes the URLs. The questions appear on the page, in its FAQPage
data and in the twin, so they always match.

Keywords behind each page are in Ademvnion/circuit-keywords-2026-12-14.md.
"""

UNO = {'id': 'uno', 'type': 'uno', 'x': 40, 'y': 230, 'attrs': {}}


def part(id, type, x, y, **attrs):
    return {'id': id, 'type': type, 'x': x, 'y': y, 'attrs': attrs}


def wires(*pairs):
    out = []
    for i, (a, b) in enumerate(pairs):
        pa, pb = a.split('.', 1), b.split('.', 1)
        out.append({'id': f'w{i + 1}', 'a': {'part': pa[0], 'pin': pa[1]}, 'b': {'part': pb[0], 'pin': pb[1]}, 'points': []})
    return out


def circuit(parts, pairs):
    return {'parts': [UNO] + parts, 'wires': wires(*pairs)}


def led_on(pin, rid, lid, x, y, colour):
    """A resistor and an LED from an Arduino pin to GND."""
    return ([part(rid, 'resistor', x, y + 50, value=220), part(lid, 'led', x + 102, y, color=colour)],
            [(f'uno.{pin}', f'{rid}.1'), (f'{rid}.2', f'{lid}.A'), (f'{lid}.C', 'uno.GND.1')])


def leds(*specs):
    parts, pairs = [], []
    for s in specs:
        p, w = led_on(*s)
        parts += p
        pairs += w
    return parts, pairs


_blink_parts, _blink_pairs = leds((13, 'r1', 'led1', 300, 30, 'red'))
_pwm_parts, _pwm_pairs = leds((9, 'r1', 'led1', 300, 30, 'blue'))
_pot_led_parts, _pot_led_pairs = leds((9, 'r1', 'led1', 250, 20, 'yellow'))
_two_parts, _two_pairs = leds((13, 'r1', 'led1', 250, 30, 'red'), (12, 'r2', 'led2', 450, 30, 'green'))
_tl_parts, _tl_pairs = leds((12, 'r1', 'led1', 260, 10, 'red'), (11, 'r2', 'led2', 450, 10, 'yellow'),
                            (10, 'r3', 'led3', 640, 10, 'green'))

GUIDES = [
    # ------------------------------------------------------------------
    {
        'slug': 'ultrasonic-sensor',
        'title': 'Arduino Ultrasonic Sensor (HC-SR04): Wiring, Code and a Free Simulator',
        'h1': 'Arduino ultrasonic sensor (HC-SR04)',
        'short': 'Ultrasonic sensor HC-SR04',
        'description': 'How to wire an HC-SR04 ultrasonic distance sensor to an Arduino, the code that reads it in centimetres, and a free simulator to run it in your browser.',
        'lede': 'The HC-SR04 measures distance with sound: it sends a click you cannot hear and times the echo. Wire four pins, send a 10 µs pulse, read the echo time, divide by 58 and you have centimetres.',
        'parts': ['Arduino Uno', 'HC-SR04 ultrasonic sensor', '4 jumper wires'],
        'wiring': [('VCC', '5V', 'power'), ('GND', 'GND', 'ground'), ('TRIG', 'pin 7', 'the Arduino starts a measurement here'),
                   ('ECHO', 'pin 6', 'the sensor answers here with a pulse as long as the echo took')],
        'circuit': circuit([part('sonar1', 'sonar', 320, 40, cm=75)],
                           [('sonar1.VCC', 'uno.5V'), ('sonar1.GND', 'uno.GND.2'), ('sonar1.TRIG', 'uno.7'), ('sonar1.ECHO', 'uno.6')]),
        'code': '''// HC-SR04 distance sensor. Open the Plotter tab, then move the
// distance slider in the sensor's panel.
const int TRIG = 7;
const int ECHO = 6;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  // A 10 microsecond pulse on TRIG starts one measurement.
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);

  // ECHO stays HIGH for as long as the sound took to go out and back.
  long duration = pulseIn(ECHO, HIGH, 30000);  // give up after 30 ms
  long cm = (duration + 29) / 58;               // 58 us per cm, rounded

  if (duration == 0) {
    Serial.println("out of range");
  } else {
    Serial.print("distance_cm:");
    Serial.println(cm);
  }
  delay(100);
}
''',
        'how': [
            '<code>pulseIn(ECHO, HIGH, 30000)</code> waits for the echo pin to go HIGH and returns how many microseconds it stayed HIGH. That is the round trip of the sound.',
            'Sound covers about 1 cm in 29 µs, and the pulse covers the distance twice (there and back), so microseconds ÷ 58 = centimetres. Divide by 148 for inches.',
            'The 30000 at the end is a timeout: with nothing in range, <code>pulseIn</code> returns 0 after 30 ms instead of waiting a full second.',
            'Printing <code>distance_cm:42</code> (a label, a colon, the number) is what lets the Serial Plotter draw it as a named line.',
        ],
        'try': [
            'Drag the distance slider below 20 cm and watch the plot drop.',
            'Add a buzzer on pin 8 and call <code>tone(8, 880, 50)</code> when <code>cm &lt; 30</code>: that is a parking sensor. The <a href="/circuit/#ex=obstacle-alarm">obstacle alarm example</a> does exactly this.',
            'Show the reading on a screen with the <a href="/arduino-simulator/lcd-i2c/">LCD I2C guide</a>.',
        ],
        'problems': [
            '<strong>Always 0:</strong> TRIG and ECHO are swapped, or the object is further than about 4 m.',
            '<strong>Numbers jump around:</strong> soft or angled surfaces scatter the sound. Take three readings and use the middle one.',
            '<strong>Readings freeze the rest of the sketch:</strong> lower the timeout in <code>pulseIn</code>; the default waits up to one second.',
        ],
        'questions': [
            ('How do I convert the HC-SR04 echo time to centimetres?',
             'Divide the echo time in microseconds by 58. Sound travels about 1 cm every 29 µs and the echo covers the distance twice, there and back, so 29 × 2 = 58. For inches, divide by 148.'),
            ('What is the range of the HC-SR04?',
             'About 2 cm to 4 m. Closer than 2 cm the echo returns before the sensor is ready to listen; past 4 m it is too faint. Hard, flat surfaces facing the sensor give the steadiest readings.'),
            ('Can I test an ultrasonic sensor sketch without the sensor?',
             'Yes. Adem Circuit simulates the HC-SR04 in the browser: you set the distance with a slider and your code reads it through pulseIn() exactly as it would on a real Uno. It is free and needs no sign-up.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'push-button',
        'title': 'Arduino Push Button: INPUT_PULLUP, Debounce and Code (Free Simulator)',
        'h1': 'Arduino push button',
        'short': 'Push button',
        'description': 'How to wire a push button to an Arduino with INPUT_PULLUP, read it with digitalRead, debounce it and toggle an LED, with a free simulator to try it.',
        'lede': 'A push button is the simplest input there is, and it still catches people out twice: the pin floats if nothing holds it, and the contacts bounce. INPUT_PULLUP fixes the first, a 30 ms check fixes the second.',
        'parts': ['Arduino Uno', 'Push button', 'LED', '220 Ω resistor'],
        'wiring': [('Button, one side', 'pin 2', 'the input'), ('Button, other side', 'GND', 'pressing pulls pin 2 to LOW'),
                   ('Resistor → LED long leg (A)', 'pin 13', 'the output'), ('LED short leg (C)', 'GND', 'ground')],
        'circuit': circuit([part('button1', 'button', 300, 70, color='red'), part('r1', 'resistor', 420, 110, value=220),
                            part('led1', 'led', 520, 40, color='green')],
                           [('uno.2', 'button1.1.r'), ('button1.2.l', 'uno.GND.1'), ('uno.13', 'r1.1'), ('r1.2', 'led1.A'), ('led1.C', 'uno.GND.1')]),
        'code': '''// Each press of the button switches the LED on or off.
const int BUTTON = 2;
const int LED = 13;

bool ledOn = false;
bool lastPressed = false;
unsigned long lastChange = 0;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);  // HIGH when up, LOW when pressed
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Click the button");
}

void loop() {
  bool pressed = digitalRead(BUTTON) == LOW;

  // Accept a change only if the last one was over 30 ms ago (debounce).
  if (pressed != lastPressed && millis() - lastChange > 30) {
    lastChange = millis();
    lastPressed = pressed;
    if (pressed) {
      ledOn = !ledOn;
      digitalWrite(LED, ledOn ? HIGH : LOW);
      Serial.println(ledOn ? "LED on" : "LED off");
    }
  }
}
''',
        'how': [
            '<code>INPUT_PULLUP</code> turns on a resistor inside the chip that holds pin 2 HIGH. Pressing the button connects the pin to GND, so <strong>pressed reads LOW</strong>. No external resistor needed.',
            'The sketch acts on the <em>change</em> from released to pressed, not on the button being held, so one press flips the LED once.',
            'Real button contacts bounce for a few milliseconds and look like several presses. Ignoring changes that come less than 30 ms apart is the simplest debounce.',
        ],
        'try': [
            'Click the button in the simulator and watch D2 drop to LOW in the pin strip.',
            'Count presses: add <code>int presses = 0;</code> and <code>presses++</code> inside <code>if (pressed)</code>, then print it.',
            'Remove the debounce check and see why it matters on a real board (in the simulator the button never bounces).',
        ],
        'problems': [
            '<strong>Reads random HIGH and LOW:</strong> the pin is floating. Use <code>INPUT_PULLUP</code> or add a 10 kΩ resistor to GND (and wire the button to 5V).',
            '<strong>Logic feels backwards:</strong> with a pull-up, pressed is LOW. Compare with <code>== LOW</code>.',
            '<strong>One press counts several times:</strong> add the debounce check above.',
        ],
        'questions': [
            ('Why does my Arduino button read LOW when pressed?',
             'Because it is wired with a pull-up. INPUT_PULLUP holds the pin HIGH through an internal resistor, and the button connects it to ground when pressed, so pressed reads LOW and released reads HIGH.'),
            ('Do I need a resistor for a push button on Arduino?',
             'Not if you use pinMode(pin, INPUT_PULLUP): the Uno has a pull-up resistor of about 20–50 kΩ inside each pin. Without it, you need an external 10 kΩ resistor, or the pin floats and reads random values.'),
            ('What is button debouncing?',
             'The metal contacts in a button bounce for a few milliseconds when pressed, which the Arduino can read as several presses. Debouncing ignores changes that come too soon after the last one, usually 20–50 ms.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'potentiometer',
        'title': 'Arduino Potentiometer and analogRead(): Wiring and Code (Free Simulator)',
        'h1': 'Arduino potentiometer and analogRead()',
        'short': 'Potentiometer and analogRead',
        'description': 'Wire a potentiometer to an Arduino, read it with analogRead (0 to 1023), convert it to volts and use it to dim an LED. Try it free in a browser simulator.',
        'lede': 'A potentiometer is a knob that divides the voltage between 0 and 5 V. analogRead() turns that voltage into a number from 0 to 1023, and map() turns the number into whatever you need: brightness, an angle, a speed.',
        'parts': ['Arduino Uno', '10 kΩ potentiometer', 'LED', '220 Ω resistor'],
        'wiring': [('Potentiometer, outer leg', '5V', 'top of the range'), ('Potentiometer, other outer leg', 'GND', 'bottom of the range'),
                   ('Potentiometer, middle leg (wiper)', 'A0', 'the voltage the knob sets'), ('Resistor → LED', 'pin 9', 'a PWM pin, so it can dim')],
        'circuit': circuit([part('pot1', 'pot', 520, 60, value=700)] + _pot_led_parts,
                           [('pot1.GND', 'uno.GND.2'), ('pot1.VCC', 'uno.5V'), ('pot1.SIG', 'uno.A0')] + _pot_led_pairs),
        'code': '''// Turn the knob: the reading on Serial and the LED brightness follow it.
const int KNOB = A0;
const int LED = 9;   // a PWM pin, so analogWrite can dim it

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(KNOB);                  // 0 to 1023
  int brightness = map(raw, 0, 1023, 0, 255);  // analogWrite takes 0 to 255
  float volts = raw * (5.0 / 1023.0);

  analogWrite(LED, brightness);

  Serial.print("raw:");
  Serial.print(raw);
  Serial.print(",brightness:");
  Serial.print(brightness);
  Serial.print(",volts:");
  Serial.println(volts);                       // two decimals by default
  delay(50);
}
''',
        'how': [
            'The Uno reads analog pins A0–A5 with a 10-bit converter: 0 V gives 0, 5 V gives 1023.',
            '<code>map(raw, 0, 1023, 0, 255)</code> rescales the reading to the 0–255 range that <code>analogWrite</code> expects.',
            'Volts = reading × 5.0 ÷ 1023. Use 5.0, not 5, or integer maths rounds everything to 0.',
        ],
        'try': [
            'Drag the knob (or its slider in the panel) and watch the LED and the Plotter.',
            'Steer a servo with it instead: the <a href="/circuit/#ex=knob-servo">knob steers a servo example</a>.',
            'Swap the two outer legs and the knob works backwards.',
        ],
        'problems': [
            '<strong>Reading stuck at 0 or 1023:</strong> the wiper (middle leg) is not on the analog pin, or one outer leg is not connected.',
            '<strong>LED does not dim, only on or off:</strong> it is on a pin without PWM. Use 3, 5, 6, 9, 10 or 11.',
            '<strong>Reading jitters by a few counts:</strong> normal on real hardware; average several readings.',
        ],
        'questions': [
            ('What range does analogRead return on an Arduino Uno?',
             '0 to 1023. The Uno has a 10-bit analog-to-digital converter, so 0 V reads 0 and 5 V reads 1023, about 4.9 mV per step.'),
            ('How do I wire a potentiometer to an Arduino?',
             'The two outer legs go to 5V and GND, and the middle leg (the wiper) goes to an analog pin such as A0. Turning the knob moves the wiper voltage between 0 and 5 V, which analogRead(A0) reports as 0 to 1023.'),
            ('How do I convert analogRead to volts?',
             'Multiply the reading by 5.0 and divide by 1023: float volts = analogRead(A0) * (5.0 / 1023.0). Use a decimal number like 5.0 so the maths is not done in whole numbers.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'pwm',
        'title': 'Arduino PWM and analogWrite(): How It Works, with a Live Demo',
        'h1': 'Arduino PWM and analogWrite()',
        'short': 'PWM and analogWrite',
        'description': 'What PWM is, which Arduino Uno pins support analogWrite, and how to fade an LED, with a free simulator that shows the duty cycle of each pin live.',
        'lede': 'An Arduino pin can only be on or off. PWM fakes everything in between by switching very fast: on 25% of the time looks like a quarter-bright LED. analogWrite(pin, 0–255) sets that share.',
        'parts': ['Arduino Uno', 'LED', '220 Ω resistor'],
        'wiring': [('Resistor → LED long leg (A)', 'pin 9', 'a PWM pin'), ('LED short leg (C)', 'GND', 'ground')],
        'circuit': circuit(_pwm_parts, _pwm_pairs),
        'code': '''// PWM: the LED on pin 9 breathes in and out.
// Watch D9 in the pin strip: the bar is the share of time the pin is on.
const int LED = 9;

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int level = 0; level <= 255; level += 5) {
    analogWrite(LED, level);
    Serial.println(level);
    delay(20);
  }
  for (int level = 255; level >= 0; level -= 5) {
    analogWrite(LED, level);
    Serial.println(level);
    delay(20);
  }
}
''',
        'how': [
            '<code>analogWrite(9, 64)</code> keeps pin 9 on for 64/255 ≈ 25% of each cycle. The LED blinks hundreds of times a second, so your eye sees it dim.',
            'On the Uno only pins <strong>3, 5, 6, 9, 10 and 11</strong> can do this (marked ~ on the board). Pins 5 and 6 run at about 980 Hz, the others at about 490 Hz.',
            '<code>analogWrite</code> sets the pin to output by itself, so no <code>pinMode</code> is needed.',
        ],
        'try': [
            'Watch the D9 row of the pin strip: the bar grows and shrinks with the duty cycle.',
            'Change <code>delay(20)</code> to <code>delay(5)</code> for a faster breath.',
            'Drive a motor speed the same way: the <a href="/arduino-simulator/dc-motor-l298n/">DC motor guide</a>.',
        ],
        'problems': [
            '<strong>LED only turns fully on or off:</strong> the pin has no PWM. Move it to 3, 5, 6, 9, 10 or 11.',
            '<strong>PWM on pins 9 and 10 stops when a servo is attached:</strong> the Servo library takes timer 1. Use 3, 5, 6 or 11 for PWM instead.',
            '<strong>Fade looks uneven:</strong> eyes are not linear; squaring the level (<code>level * level / 255</code>) looks smoother.',
        ],
        'questions': [
            ('Which Arduino Uno pins support PWM?',
             'Pins 3, 5, 6, 9, 10 and 11, marked with a ~ on the board. Pins 5 and 6 run at about 980 Hz and the others at about 490 Hz.'),
            ('What is the range of analogWrite?',
             '0 to 255. 0 keeps the pin off, 255 keeps it on, and 128 turns it on about half the time. It is a duty cycle, not a real voltage: the pin is always either 0 V or 5 V.'),
            ('Does analogWrite output a real analog voltage?',
             'No. On the Uno it switches the pin fully on and off very fast (PWM). An LED or motor averages the pulses, so it behaves as if the voltage were lower. For a true steady voltage you need a filter or a DAC.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'buzzer',
        'title': 'Arduino Buzzer and tone(): Play Notes and Beeps (Free Simulator)',
        'h1': 'Arduino buzzer and tone()',
        'short': 'Buzzer and tone()',
        'description': 'Wire a piezo buzzer to an Arduino and play beeps and notes with tone() and noTone(), with a free simulator that plays the sound in your browser.',
        'lede': 'A passive piezo buzzer clicks every time its pin changes. tone(pin, frequency) makes the pin change that many times a second, and the clicks become a note. 440 is the A above middle C.',
        'parts': ['Arduino Uno', 'Passive piezo buzzer'],
        'wiring': [('Buzzer +', 'pin 8', 'the note'), ('Buzzer −', 'GND', 'ground')],
        'circuit': circuit([part('buzzer1', 'buzzer', 420, 60)], [('buzzer1.2', 'uno.8'), ('buzzer1.1', 'uno.GND.1')]),
        'code': '''// tone() plays a note on the buzzer. Press Run with your sound on.
const int BUZZER = 8;

// Notes in hertz (0 is a rest) and how long each lasts, in ms.
int notes[]     = {523, 587, 659, 698, 784, 0, 784, 659, 523};
int durations[] = {200, 200, 200, 200, 400, 200, 200, 200, 600};

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < 9; i++) {
    if (notes[i] == 0) {
      noTone(BUZZER);
    } else {
      tone(BUZZER, notes[i]);
    }
    Serial.println(notes[i]);
    delay(durations[i]);
  }
  noTone(BUZZER);
  delay(1500);
}
''',
        'how': [
            '<code>tone(8, 523)</code> starts a square wave of 523 Hz (a C) on pin 8 and returns straight away; the note keeps playing until <code>noTone(8)</code> or the next <code>tone</code>.',
            '<code>tone(pin, frequency, duration)</code> stops by itself after the duration, but the sketch does not wait for it: add a <code>delay</code> if the next line should wait.',
            'Only one tone can play at a time on the Uno, and while it plays, PWM on pins 3 and 11 does not work (they share the timer).',
        ],
        'try': [
            'Change a number in <code>notes[]</code>: 440 is A, 880 is the A an octave up.',
            'Make a beep that speeds up as something gets closer: the <a href="/circuit/#ex=obstacle-alarm">obstacle alarm example</a>.',
            'Play a short beep on each button press with the <a href="/arduino-simulator/push-button/">push button guide</a>.',
        ],
        'problems': [
            '<strong>Only a click, no note:</strong> you have an active buzzer (it has its own oscillator). It beeps with <code>digitalWrite(pin, HIGH)</code> and cannot play notes; use a passive one for <code>tone</code>.',
            '<strong>Very quiet:</strong> piezos are loudest near 2–4 kHz.',
            '<strong>Another pin stopped dimming:</strong> <code>tone()</code> borrows timer 2, used by PWM on pins 3 and 11.',
        ],
        'questions': [
            ('How do I make a buzzer beep with Arduino?',
             'Connect the buzzer between a digital pin and GND and call tone(pin, frequency), for example tone(8, 1000) for a 1 kHz beep, then noTone(8) to stop. tone(8, 1000, 200) beeps for 200 ms on its own.'),
            ('What is the difference between an active and a passive buzzer?',
             'An active buzzer has a built-in oscillator and beeps at one fixed pitch when you apply power, so digitalWrite is enough. A passive buzzer needs a changing signal, so tone() can play any note on it.'),
            ('Can Arduino play two tones at once?',
             'Not with the built-in tone() function on an Uno: it drives one pin at a time. Calling tone() on a second pin does nothing until noTone() stops the first.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'servo-motor',
        'title': 'Arduino Servo Motor: Wiring, Servo Library Code and a Free Simulator',
        'h1': 'Arduino servo motor',
        'short': 'Servo motor',
        'description': 'How to wire a hobby servo to an Arduino, sweep it with the Servo library, and why it needs its own power on a real robot. Try it free in a browser simulator.',
        'lede': 'A hobby servo turns to the angle you ask for and holds it, which is why robot arms, grippers and steering use them. Three wires: power, ground and a signal that the Servo library sends for you.',
        'parts': ['Arduino Uno', 'Hobby servo (SG90 or MG90S)'],
        'wiring': [('Brown or black wire (GND)', 'GND', 'ground'), ('Red wire (V+)', '5V', 'power; use a separate supply on a real robot'),
                   ('Orange or yellow wire (signal)', 'pin 9', 'the angle, as a pulse width')],
        'circuit': circuit([part('servo1', 'servo', 380, 30)], [('servo1.GND', 'uno.GND.1'), ('servo1.V+', 'uno.5V'), ('servo1.PWM', 'uno.9')]),
        'code': '''// A servo sweeps from 0 to 180 degrees and back.
#include <Servo.h>

Servo myServo;

void setup() {
  myServo.attach(9);   // the signal wire is on pin 9
  Serial.begin(9600);
}

void loop() {
  for (int angle = 0; angle <= 180; angle++) {
    myServo.write(angle);
    Serial.println(angle);
    delay(10);
  }
  delay(300);
  for (int angle = 180; angle >= 0; angle--) {
    myServo.write(angle);
    Serial.println(angle);
    delay(10);
  }
  delay(300);
}
''',
        'how': [
            'A servo reads the width of a pulse sent 50 times a second: about 544 µs means 0°, about 2400 µs means 180°. <code>myServo.write(angle)</code> works out the width for you.',
            'The servo keeps holding the last angle you wrote until you write another, so the sketch does not need to repeat it.',
            'The small <code>delay(10)</code> per degree sets the speed of the sweep; the servo itself would jump as fast as its motor allows.',
        ],
        'try': [
            'Steer it with a knob: the <a href="/circuit/#ex=knob-servo">knob steers a servo example</a>.',
            'Replace the loops with <code>myServo.write(45); delay(1000); myServo.write(135); delay(1000);</code> for a two-position gripper.',
            'Open the Plotter tab to see the angle as a triangle wave.',
        ],
        'problems': [
            '<strong>The Arduino resets when the servo moves:</strong> the servo draws more current than the USB 5V can give. Power servos from a separate 5–6 V supply and join its ground to the Arduino GND.',
            '<strong>It jitters at the ends:</strong> cheap servos cannot reach a full 0° or 180°. Stay within 10–170°, or use <code>attach(9, 600, 2300)</code> to set your own limits.',
            '<strong>PWM stopped on pins 9 and 10:</strong> the Servo library uses timer 1. Put LEDs you want to dim on other PWM pins.',
        ],
        'questions': [
            ('Which Arduino pin should I use for a servo?',
             'Any digital pin works with the Servo library, but pin 9 is the usual choice. Attaching any servo disables analogWrite on pins 9 and 10 on an Uno, because the library uses timer 1.'),
            ('Can I power a servo from the Arduino 5V pin?',
             'One small SG90 doing light work usually runs from the Uno 5V pin. Anything bigger, or several servos, needs its own 5–6 V supply with its ground joined to the Arduino ground, or the board browns out and resets.'),
            ('How do I make a servo move slower?',
             'Step the angle one degree at a time with a short delay between steps, for example write(angle) then delay(15) inside a for loop. A longer delay gives a slower move.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'serial-monitor-plotter',
        'title': 'Arduino Serial Monitor and Serial Plotter: Print and Graph Values Online',
        'h1': 'Arduino Serial Monitor and Serial Plotter',
        'short': 'Serial Monitor and Plotter',
        'description': 'How Serial.begin, Serial.print and println work, the format the Serial Plotter needs to draw several labelled lines, and a free online monitor and plotter to try it.',
        'lede': 'Serial is how an Arduino talks back to you. print text to read it in the Serial Monitor; print numbers in the right format and the Serial Plotter draws them as live lines.',
        'parts': ['Arduino Uno', 'Potentiometer (to have something to plot)'],
        'wiring': [('Potentiometer, outer legs', '5V and GND', 'the range'), ('Potentiometer, middle leg', 'A0', 'the value to plot')],
        'circuit': circuit([part('pot1', 'pot', 360, 60, value=600)],
                           [('pot1.GND', 'uno.GND.2'), ('pot1.VCC', 'uno.5V'), ('pot1.SIG', 'uno.A0')]),
        'code': '''// Serial Monitor and Plotter. Turn the knob, then open the Plotter tab.
const int KNOB = A0;

void setup() {
  Serial.begin(9600);            // the speed; the monitor must use the same
  Serial.println("Starting");
}

void loop() {
  int knob = analogRead(KNOB);
  int wave = 512 + 400 * sin(millis() / 300.0);

  // One line per reading: label:value pairs separated by commas.
  Serial.print("knob:");
  Serial.print(knob);
  Serial.print(",wave:");
  Serial.println(wave);
  delay(30);
}
''',
        'how': [
            '<code>Serial.begin(9600)</code> opens the connection at 9600 bits per second. The monitor has to be set to the same speed, or you get garbage characters.',
            '<code>print</code> sends text and stays on the line; <code>println</code> adds a line break. The plotter treats each line as one moment in time.',
            'Plotter format: <code>label:value,label:value</code> followed by a line break gives named lines. Plain numbers separated by spaces or commas also work.',
        ],
        'try': [
            'Switch between the Serial and Plotter tabs while it runs.',
            'Add a third line: <code>Serial.print(",half:"); Serial.print(knob / 2);</code> before the <code>println</code>.',
            'Print text in the middle of the numbers and see the plotter skip those lines.',
        ],
        'problems': [
            '<strong>Garbage characters:</strong> the baud rate in the monitor does not match <code>Serial.begin</code>.',
            '<strong>Plotter shows nothing:</strong> each reading needs to end with <code>println</code>, and the line must contain only numbers or label:number pairs.',
            '<strong>Sketch slows down:</strong> at 9600 baud a 20-character line takes about 20 ms to send. Print less often or use 115200.',
        ],
        'questions': [
            ('How do I plot multiple values in the Arduino Serial Plotter?',
             'Print them on one line separated by commas or spaces and end the line with println. With labels, use label:value pairs, for example Serial.print("a:"); Serial.print(a); Serial.print(",b:"); Serial.println(b);'),
            ('What baud rate should I use for Arduino Serial?',
             '9600 is the common default and fine for a few readings a second. Use 115200 when printing a lot. Whatever you choose, the Serial Monitor must be set to the same speed.'),
            ('Can I use the Arduino Serial Monitor online?',
             'Yes. Adem Circuit runs your sketch in the browser with a built-in Serial Monitor and Serial Plotter, free and with no sign-up. It shows what an Uno would print, without a board connected.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'millis',
        'title': 'Arduino millis() Instead of delay(): Do Two Things at Once',
        'h1': 'Arduino millis() instead of delay()',
        'short': 'millis() instead of delay()',
        'description': 'Why delay() stops your whole sketch, and how to use millis() to blink two LEDs at different speeds and still read sensors. With a free simulator to run it.',
        'lede': 'delay(500) freezes the whole Arduino for half a second: no buttons, no sensors. millis() tells you how long the board has been running, so you can check the time and act when it is due, without ever waiting.',
        'parts': ['Arduino Uno', '2 LEDs', '2 × 220 Ω resistors'],
        'wiring': [('Resistor → red LED', 'pin 13', 'blinks every 500 ms'), ('Resistor → green LED', 'pin 12', 'blinks every 150 ms'),
                   ('Both LED short legs', 'GND', 'ground')],
        'circuit': circuit(_two_parts, _two_pairs),
        'code': '''// Two LEDs blink at different speeds, with no delay() anywhere.
const int LED_A = 13;
const int LED_B = 12;

unsigned long lastA = 0;
unsigned long lastB = 0;
bool onA = false;
bool onB = false;

void setup() {
  pinMode(LED_A, OUTPUT);
  pinMode(LED_B, OUTPUT);
}

void loop() {
  unsigned long now = millis();   // ms since the board started

  if (now - lastA >= 500) {       // every 500 ms
    lastA = now;
    onA = !onA;
    digitalWrite(LED_A, onA);
  }

  if (now - lastB >= 150) {       // every 150 ms
    lastB = now;
    onB = !onB;
    digitalWrite(LED_B, onB);
  }
  // loop() never waits, so it is free to read buttons and sensors here
}
''',
        'how': [
            '<code>millis()</code> returns the milliseconds since the board started, as an <code>unsigned long</code>.',
            'Each LED remembers when it last changed. When <code>now - last</code> reaches its interval, it toggles and records the time.',
            'Write it as <code>now - last &gt;= interval</code>, not <code>now &gt;= last + interval</code>: the subtraction keeps working when millis() wraps back to 0 after about 49.7 days.',
        ],
        'try': [
            'Watch D12 and D13 in the pin strip: two independent rhythms.',
            'Add a third LED on pin 11 with its own interval.',
            'Add a button from the <a href="/arduino-simulator/push-button/">push button guide</a>: it reacts instantly, because nothing ever waits.',
        ],
        'problems': [
            '<strong>Timing goes wrong after a while:</strong> the time variables are <code>int</code>. Use <code>unsigned long</code>.',
            '<strong>Nothing happens:</strong> <code>last = now</code> is missing, so the condition is always true or never resets.',
            '<strong>Still sluggish:</strong> a <code>delay()</code> is hiding somewhere else in <code>loop()</code>, or in a function it calls.',
        ],
        'questions': [
            ('What is the difference between millis() and delay() on Arduino?',
             'delay(ms) stops the sketch for that long and nothing else runs. millis() just returns the time since start-up, so the sketch can check whether enough time has passed and keep doing other work in between.'),
            ('Does millis() overflow?',
             'Yes, after about 49.7 days it wraps back to 0. Comparisons written as millis() - start >= interval with unsigned long variables still work across the wrap.'),
            ('How do I blink two LEDs at different rates on Arduino?',
             'Give each LED its own last-changed time and interval, and in loop() toggle each one when millis() minus its last time reaches its interval. No delay() is used, so both run independently.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'blink',
        'title': 'Arduino Blink: Your First Sketch, Explained Line by Line (Free Simulator)',
        'h1': 'Arduino blink: your first sketch',
        'short': 'Blink an LED',
        'description': 'The Arduino blink sketch explained line by line: pinMode, digitalWrite, delay, and why the LED needs a resistor. Run it free in your browser, no board needed.',
        'lede': 'Blink is the "hello world" of Arduino: one LED, one resistor, four lines of code. It teaches the two halves of every sketch, setup() that runs once and loop() that runs forever.',
        'parts': ['Arduino Uno', 'LED', '220 Ω resistor'],
        'wiring': [('Resistor', 'pin 13', 'limits the current'), ('Resistor → LED long leg (A)', '', 'the positive side'), ('LED short leg (C)', 'GND', 'ground')],
        'circuit': circuit(_blink_parts, _blink_pairs),
        'code': '''// Blink: the LED on pin 13 is on for one second, then off for one second.
void setup() {
  pinMode(13, OUTPUT);      // pin 13 drives something
}

void loop() {
  digitalWrite(13, HIGH);   // 5 V: LED on
  delay(1000);              // wait 1000 ms
  digitalWrite(13, LOW);    // 0 V: LED off
  delay(1000);
}
''',
        'how': [
            '<code>setup()</code> runs once when the board starts; <code>loop()</code> runs again and again for as long as it has power.',
            '<code>pinMode(13, OUTPUT)</code> makes pin 13 an output. <code>digitalWrite(13, HIGH)</code> puts 5 V on it; <code>LOW</code> puts 0 V.',
            'The 220 Ω resistor limits the current to about 15 mA. Without it the LED, and eventually the pin, can burn out.',
            'Pin 13 also drives the small LED marked L on the Uno, so blink works even with nothing plugged in.',
        ],
        'try': [
            'Change both delays to 100 for a fast blink, or make them different for a heartbeat.',
            'Blink two LEDs at different speeds without <code>delay</code>: the <a href="/arduino-simulator/millis/">millis() guide</a>.',
            'Fade instead of blink with the <a href="/arduino-simulator/pwm/">PWM guide</a>.',
        ],
        'problems': [
            '<strong>LED never lights:</strong> it is in backwards. The long leg (A) goes towards the pin, the short leg (C) to GND.',
            '<strong>Upload works but nothing blinks:</strong> the LED is on a different pin from the one in the code.',
            '<strong>Very dim:</strong> the resistor is too big; 220–330 Ω is right for 5 V.',
        ],
        'questions': [
            ('What does the Arduino blink code do?',
             'It sets pin 13 as an output in setup(), then in loop() turns it on with digitalWrite(13, HIGH), waits one second with delay(1000), turns it off and waits again, forever.'),
            ('Which resistor should I use with an LED on Arduino?',
             '220 Ω or 330 Ω for a standard LED on a 5 V Uno pin. That keeps the current around 10–15 mA, bright enough to see and safe for the LED and the pin.'),
            ('Can I run the Arduino blink sketch without a board?',
             'Yes. Adem Circuit compiles the blink sketch with the real Arduino compiler and runs it on a simulated Uno in your browser, free, with no download and no sign-up.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'dc-motor-l298n',
        'title': 'Arduino DC Motor with L298N: Speed and Direction Code (Free Simulator)',
        'h1': 'Arduino DC motor with an L298N driver',
        'short': 'DC motor with L298N',
        'description': 'How to drive a DC motor from an Arduino with an L298N motor driver: IN1 and IN2 for direction, ENA with analogWrite for speed. Try it free in a simulator.',
        'lede': 'An Arduino pin cannot power a motor; it can only tell a driver what to do. With an L298N, two pins choose the direction and one PWM pin sets the speed. Two of these make a robot car.',
        'parts': ['Arduino Uno', 'L298N motor driver', 'DC gear motor', 'Battery pack for the motor (6–12 V)'],
        'wiring': [('IN1', 'pin 4', 'direction'), ('IN2', 'pin 7', 'direction'), ('ENA (remove its jumper)', 'pin 5', 'speed, a PWM pin'),
                   ('GND', 'GND', 'shared ground with the motor battery')],
        'circuit': circuit([part('motor1', 'motor', 420, 30)],
                           [('motor1.IN1', 'uno.4'), ('motor1.IN2', 'uno.7'), ('motor1.EN', 'uno.5'), ('motor1.GND', 'uno.GND.1')]),
        'code': '''// DC motor through an L298N driver: speed up, stop, then reverse.
const int ENA = 5;   // speed (a PWM pin)
const int IN1 = 4;   // direction
const int IN2 = 7;

// -255 is full reverse, 0 is stop, 255 is full forward.
void setMotor(int speed) {
  digitalWrite(IN1, speed > 0 ? HIGH : LOW);
  digitalWrite(IN2, speed < 0 ? HIGH : LOW);
  analogWrite(ENA, abs(speed));
  Serial.println(speed);
}

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int s = 0; s <= 255; s += 15) { setMotor(s); delay(80); }
  delay(800);
  setMotor(0);
  delay(800);
  for (int s = 0; s >= -255; s -= 15) { setMotor(s); delay(80); }
  delay(800);
  setMotor(0);
  delay(800);
}
''',
        'how': [
            'IN1 HIGH and IN2 LOW turns the motor one way; IN1 LOW and IN2 HIGH turns it the other; both LOW lets it coast to a stop.',
            '<code>analogWrite(ENA, 0–255)</code> sets the speed by switching the motor power on and off quickly (PWM).',
            'Wrapping it in <code>setMotor(-255…255)</code> keeps the rest of the sketch simple: one number for speed and direction.',
        ],
        'try': [
            'Watch the motor in the simulator change direction, and the D5 row of the pin strip show the speed.',
            'Control it with a knob: the <a href="/circuit/#ex=motor-knob">motor speed and direction example</a>.',
            'Stop when something is close, using the <a href="/arduino-simulator/ultrasonic-sensor/">ultrasonic sensor guide</a>.',
        ],
        'problems': [
            '<strong>Motor does not turn at low speed:</strong> real motors need a minimum (often 80–120 out of 255) before they overcome friction.',
            '<strong>Speed does not change:</strong> the ENA jumper is still on the L298N, which ties ENA to full speed. Remove it and wire ENA to a PWM pin.',
            '<strong>Arduino resets or acts strangely:</strong> the motor is powered from the Arduino. Use a separate battery and join the grounds.',
        ],
        'questions': [
            ('How do I control the speed of a DC motor with Arduino?',
             'Through a driver such as an L298N: connect its ENA pin to an Arduino PWM pin and set the speed with analogWrite(ENA, 0 to 255). The direction pins IN1 and IN2 choose which way it turns.'),
            ('Why do I need a motor driver like the L298N?',
             'An Arduino pin can supply about 20 mA, and a small DC motor needs hundreds of milliamps and can send voltage spikes back. The driver switches the motor battery under the control of the Arduino pins.'),
            ('How do I reverse a DC motor with Arduino?',
             'Swap the levels on the driver\'s direction pins: IN1 HIGH and IN2 LOW for forward, IN1 LOW and IN2 HIGH for reverse. Setting both LOW stops it.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'lcd-i2c',
        'title': 'Arduino LCD I2C (16x2) with LiquidCrystal_I2C: Wiring and Code',
        'h1': 'Arduino 16×2 LCD with I2C',
        'short': '16×2 LCD with I2C',
        'description': 'Wire a 16x2 I2C LCD to an Arduino with four wires, print text with the LiquidCrystal_I2C library, and fix a blank screen. Free simulator included.',
        'lede': 'A 16×2 LCD with an I2C backpack needs only four wires: power, ground, SDA and SCL. The LiquidCrystal_I2C library then prints to it much like Serial.',
        'parts': ['Arduino Uno', '16×2 LCD with I2C backpack (PCF8574)'],
        'wiring': [('GND', 'GND', 'ground'), ('VCC', '5V', 'power'), ('SDA', 'A4', 'I2C data'), ('SCL', 'A5', 'I2C clock')],
        'circuit': circuit([part('lcd1', 'lcd', 420, 30, address=0x27)],
                           [('lcd1.GND', 'uno.GND.1'), ('lcd1.VCC', 'uno.5V'), ('lcd1.SDA', 'uno.A4'), ('lcd1.SCL', 'uno.A5')]),
        'code': '''// A 16x2 LCD on I2C: two wires for data, plus power.
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// 0x27 is the usual address; some backpacks use 0x3F.
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);     // column 0, row 0
  lcd.print("Hello, robot!");
}

void loop() {
  lcd.setCursor(0, 1);     // column 0, row 1
  lcd.print("Up ");
  lcd.print(millis() / 1000);
  lcd.print(" s");
  delay(250);
}
''',
        'how': [
            'The backpack is a small I2C chip that sets the LCD\'s 6 control lines for you, so the Arduino only needs SDA (A4) and SCL (A5) on an Uno.',
            '<code>LiquidCrystal_I2C lcd(0x27, 16, 2)</code>: the I2C address, 16 columns, 2 rows. <code>init()</code> and <code>backlight()</code> start it.',
            '<code>setCursor(column, row)</code> counts from 0. Text you print stays until you overwrite it, so pad shorter numbers with spaces.',
        ],
        'try': [
            'Change the text on the first line: 16 characters fit.',
            'Show a sensor value: the <a href="/circuit/#ex=lcd-distance">distance on a screen example</a> prints the HC-SR04 reading.',
            'Set the LCD to 0x3F in its panel and see the screen stay blank: that is what a wrong address looks like.',
        ],
        'problems': [
            '<strong>Backlight on, no text:</strong> turn the contrast screw on the back of the backpack.',
            '<strong>Blank screen:</strong> wrong address. Try 0x3F, or run an I2C scanner sketch to find it.',
            '<strong>Leftover characters:</strong> a shorter value did not cover the old one. Print spaces after it, or call <code>lcd.clear()</code> (it flickers if done every loop).',
        ],
        'questions': [
            ('Which pins does an I2C LCD use on an Arduino Uno?',
             'SDA goes to A4 and SCL goes to A5 (the Uno also repeats them on the two pins next to AREF). VCC goes to 5V and GND to GND. No other pins are needed.'),
            ('What is the I2C address of a 16x2 LCD?',
             'Usually 0x27; some backpacks use 0x3F. If the screen stays blank, try the other address or run an I2C scanner sketch, which prints the address of every device it finds.'),
            ('Why is my I2C LCD showing nothing?',
             'Most often the contrast is turned all the way down: turn the small screw on the backpack. Otherwise check the address (0x27 or 0x3F), that SDA is on A4 and SCL on A5, and that lcd.init() and lcd.backlight() are called.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'rgb-led',
        'title': 'Arduino RGB LED: Wiring and Code to Mix Any Colour (Free Simulator)',
        'h1': 'Arduino RGB LED',
        'short': 'RGB LED',
        'description': 'How to wire a common-cathode RGB LED to an Arduino and mix colours with analogWrite on three PWM pins. Includes a free simulator that shows the colour live.',
        'lede': 'An RGB LED is a red, a green and a blue LED in one case. Set each one\'s brightness with analogWrite and they mix: red and green make yellow, all three make white.',
        'parts': ['Arduino Uno', 'RGB LED (common cathode)', '3 × 220 Ω resistors on real hardware'],
        'wiring': [('R leg', 'pin 9', 'red, PWM'), ('G leg', 'pin 10', 'green, PWM'), ('B leg', 'pin 11', 'blue, PWM'), ('Common (longest) leg', 'GND', 'common cathode')],
        'circuit': circuit([part('rgb1', 'rgb', 420, 60)], [('rgb1.R', 'uno.9'), ('rgb1.G', 'uno.10'), ('rgb1.B', 'uno.11'), ('rgb1.COM', 'uno.GND.1')]),
        'code': '''// An RGB LED is three LEDs in one: mix red, green and blue.
const int RED = 9, GREEN = 10, BLUE = 11;   // all PWM pins

void colour(const char* name, int r, int g, int b) {
  analogWrite(RED, r);
  analogWrite(GREEN, g);
  analogWrite(BLUE, b);
  Serial.println(name);
  delay(800);
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  colour("red", 255, 0, 0);
  colour("green", 0, 255, 0);
  colour("blue", 0, 0, 255);
  colour("yellow", 255, 180, 0);
  colour("cyan", 0, 255, 255);
  colour("purple", 160, 0, 255);
  colour("white", 255, 255, 255);
  colour("off", 0, 0, 0);
}
''',
        'how': [
            'Each colour channel goes to its own PWM pin, so <code>analogWrite</code> can set it anywhere from 0 (off) to 255 (full).',
            'In a <strong>common-cathode</strong> LED the long leg goes to GND and HIGH means on. In a <strong>common-anode</strong> LED the long leg goes to 5V and everything is inverted: use <code>255 - value</code>.',
            'Real RGB LEDs need a resistor on each colour leg; the simulator works without them, a real LED will not last.',
        ],
        'try': [
            'Add your own colour: orange is about (255, 80, 0).',
            'Fade smoothly through every colour: the <a href="/circuit/#ex=rgb">colour-changing light example</a> also plots the three channels.',
            'Watch D9, D10 and D11 in the pin strip change with each colour.',
        ],
        'problems': [
            '<strong>Colours are inverted, white when it should be off:</strong> it is a common-anode LED. Connect the long leg to 5V and write <code>255 - value</code>.',
            '<strong>One colour never lights:</strong> that leg is on a pin without PWM, or its resistor or wire is loose.',
            '<strong>White looks pink or blue:</strong> the three LEDs are not equally bright; lower the strongest channel.',
        ],
        'questions': [
            ('How do I wire an RGB LED to an Arduino?',
             'For a common-cathode RGB LED, connect the longest leg to GND and each colour leg through a 220 Ω resistor to its own PWM pin, for example red to 9, green to 10 and blue to 11. Then set each with analogWrite.'),
            ('What is the difference between common anode and common cathode RGB LEDs?',
             'Common cathode shares the negative leg, which goes to GND, and a HIGH pin turns a colour on. Common anode shares the positive leg, which goes to 5V, and a LOW pin turns a colour on, so values are inverted.'),
            ('How do I make yellow with an RGB LED?',
             'Mix red and green with no blue: analogWrite(red, 255), analogWrite(green, about 150 to 200), analogWrite(blue, 0). Green is usually brighter, so it needs less than red.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'traffic-light',
        'title': 'Arduino Traffic Light: Wiring and Code for Three LEDs (Free Simulator)',
        'h1': 'Arduino traffic light',
        'short': 'Traffic light',
        'description': 'Build an Arduino traffic light with red, yellow and green LEDs: the wiring, the code for the sequence, and a free simulator to run it in your browser.',
        'lede': 'A traffic light is three LEDs and a fixed sequence, which makes it the classic second project: more outputs than blink, and a reason to write your first function.',
        'parts': ['Arduino Uno', 'Red, yellow and green LEDs', '3 × 220 Ω resistors'],
        'wiring': [('Resistor → red LED', 'pin 12', ''), ('Resistor → yellow LED', 'pin 11', ''), ('Resistor → green LED', 'pin 10', ''),
                   ('All LED short legs', 'GND', 'ground')],
        'circuit': circuit(_tl_parts, _tl_pairs),
        'code': '''// A traffic light: green, yellow, red, then red and yellow, then green.
const int RED = 12;
const int YELLOW = 11;
const int GREEN = 10;

void lights(bool r, bool y, bool g, int ms) {
  digitalWrite(RED, r);
  digitalWrite(YELLOW, y);
  digitalWrite(GREEN, g);
  delay(ms);
}

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
}

void loop() {
  lights(LOW, LOW, HIGH, 3000);    // green
  lights(LOW, HIGH, LOW, 1000);    // yellow
  lights(HIGH, LOW, LOW, 3000);    // red
  lights(HIGH, HIGH, LOW, 1000);   // red and yellow
}
''',
        'how': [
            'The function <code>lights(r, y, g, ms)</code> sets all three LEDs and holds them, so each step of the sequence is one line.',
            'The red-and-yellow step is the UK and European sequence. For the US sequence delete that line: green, yellow, red, repeat.',
            'Each LED has its own resistor; sharing one makes the brightness change with how many are on.',
        ],
        'try': [
            'Change the timings: a long green, a short yellow.',
            'Add a pedestrian button with the <a href="/arduino-simulator/push-button/">push button guide</a>, and use <a href="/arduino-simulator/millis/">millis()</a> so the button is read even mid-sequence.',
            'Add a beep for the crossing with the <a href="/arduino-simulator/buzzer/">buzzer guide</a>.',
        ],
        'problems': [
            '<strong>One LED never lights:</strong> it is in backwards, or its pin number in the code does not match the wiring.',
            '<strong>Button is ignored:</strong> <code>delay()</code> blocks it. Rewrite the sequence with <code>millis()</code>.',
            '<strong>LEDs look uneven:</strong> colours differ in brightness; a bigger resistor on the brightest evens them out.',
        ],
        'questions': [
            ('How do I make a traffic light with Arduino?',
             'Wire a red, a yellow and a green LED, each through a 220 Ω resistor, to three digital pins, set them as outputs, then in loop() switch them in sequence with digitalWrite and hold each step with delay.'),
            ('What is the traffic light sequence?',
             'In the US: green, yellow, red, then back to green. In the UK and much of Europe there is an extra red-and-yellow step before green.'),
            ('How do I add a pedestrian button to an Arduino traffic light?',
             'Wire a button to a pin with INPUT_PULLUP, and rewrite the sequence with millis() instead of delay() so the button is checked all the time. When it is pressed, jump to the red step at the end of the current one.'),
        ],
    },
    # ------------------------------------------------------------------
    {
        'slug': 'online-editor',
        'title': 'Arduino Online Editor and Compiler — Free, No Sign-Up, Runs the Code',
        'h1': 'Arduino online editor and compiler',
        'short': 'Online editor and compiler',
        'description': 'Write, compile and run Arduino code online for free with no account: the real Arduino compiler, errors marked on the line, a Serial Monitor and a simulated Uno.',
        'lede': 'Write Arduino code in the browser, press Run, and it is compiled with the real Arduino compiler and run on a simulated Uno, with no account and no download. Errors show on the line they are on.',
        'parts': ['Nothing: a browser is enough'],
        'wiring': [],
        'circuit': circuit(_blink_parts, _blink_pairs),
        'code': '''// Write code here and press Run (or Ctrl+Enter).
// Errors are underlined on the line they are on.
int count = 0;

void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("Compiled and running");
}

void loop() {
  digitalWrite(13, HIGH);
  delay(300);
  digitalWrite(13, LOW);
  delay(300);
  count++;
  Serial.print("blinks: ");
  Serial.println(count);
}
''',
        'how': [
            'Your sketch is compiled by the official Arduino toolchain for the Uno, the same one the Arduino IDE uses, so error messages read exactly as they would there.',
            'The compiled program then runs on an ATmega328P emulated in your browser, with the Serial Monitor and Serial Plotter built in.',
            'Libraries included: Servo, Stepper, Wire, LiquidCrystal, LiquidCrystal I2C, Keypad, DHT sensor library, Adafruit SSD1306 and Adafruit GFX. Projects save in your browser and can be shared as a link.',
        ],
        'try': [
            'Delete a semicolon and press Run to see an error underlined on its line.',
            'Start typing <code>digitalW</code> to see suggestions for Arduino functions.',
            'Open any of the guides below and press Run: each one loads its circuit and code.',
        ],
        'problems': [
            '<strong>"expected \';\' before…":</strong> the line above the marked one is missing a semicolon.',
            '<strong>"was not declared in this scope":</strong> a typo in a name, or a missing <code>#include</code>.',
            '<strong>A library is missing:</strong> only the libraries listed above are installed for now.',
        ],
        'questions': [
            ('Can I compile Arduino code online for free?',
             'Yes. Adem Circuit compiles Arduino Uno sketches online with the real Arduino compiler, free and without an account, and then runs the result on a simulated Uno so you can see it work.'),
            ('Is there an Arduino IDE online without an account?',
             'Adem Circuit is an online Arduino editor that needs no account or download: write the sketch, press Run, read compile errors on the line they are on, and watch the Serial Monitor. It targets the Arduino Uno.'),
            ('Can I upload code to my Arduino from an online editor?',
             'Not from Adem Circuit: it compiles and runs the code on a simulated board in the browser. To put the code on a real Uno, paste the finished sketch into the Arduino IDE and upload it from there.'),
        ],
    },
]

from guides_batch2 import batch2  # noqa: E402
GUIDES += batch2(circuit, part)

SITE = 'https://ademvnion.com'
for g in GUIDES:
    g['url'] = f"{SITE}/arduino-simulator/{g['slug']}/"
