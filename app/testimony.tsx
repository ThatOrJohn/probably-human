import { useState } from "react";
import { Exhibit } from "./art";
import type { samples } from "./case";

type Item = (typeof samples)[keyof typeof samples]["choices"][number][0];

// Each reply sets up the applicant's next question.
const interviews = {
  Pigeon: [
    ["I’ve never seen that checkmark in my life.", "What’s in your beak?"],
    ["A very small boomerang.", "Throw it."],
    ["I did. It came back. That’s how I knew.", "Who taught you that?"],
    ["My lawyer. Ask Gary."],
  ],
  "Library card": [
    ["I was taken from a wallet at 7:03 this morning.", "Any witnesses?"],
    ["A gym membership. But good luck getting him to show up.", "Anyone else?"],
    ["Nine coffee stamps.", "Can they help?"],
    ["We need ten."],
  ],
  Mitten: [
    ["I’d like to report a missing person.", "Describe them."],
    ["About my height. Thumb on the other side.", "Last seen?"],
    ["We went into the dryer together.", "Then what?"],
    ["I came out with a baby sock. I live alone."],
  ],
  "Hot breath": [
    ["I wrote HELP on the glass.", "Did anyone see it?"],
    ["A man outside read PLEH.", "What did he do?"],
    ["He wrote something back.", "What did it say?"],
    ["TAHW"],
  ],
  "Seat belt buckle": [
    ["I put up a warning sign.", "What did it say?"],
    ["PRESS.", "That’s an invitation."],
    ["It’s red.", "So is Hurry up."],
    ["How many times have you touched that one?"],
  ],
  "Ice cube": [
    ["Could we make this quick?", "State your full name."],
    ["Ice Cu…", "Louder, please."],
    ["glub", "Read that back."],
    ["[The stenographer wrings out her notebook.]"],
  ],
  "Steering wheel": [
    ["The applicant turned the radio down.", "Why?"],
    ["To see the house numbers better.", "Did it work?"],
    ["Yes.", "How?"],
    ["I was hoping you could tell me."],
  ],
} satisfies Record<Item, [string, string?][]>;

export function Testimony({ item }: { item: Item }) {
  const [step, advance] = useState(0);
  const [reply, question] = interviews[item][step];
  const melted = item === "Ice cube" && step >= 2;
  return (
    <div className="testimony">
      <div className="deposition" key={step}>
        <Exhibit
          name={melted ? "Water" : item}
          disguised={item === "Pigeon" && step < 3}
        />
        <div>
          <small>Exhibit A · {melted ? "Water" : item}</small>
          <div>{reply.startsWith("[") ? reply : "“" + reply + "”"}</div>
        </div>
      </div>
      {question ? (
        <button className="follow-up" onClick={() => advance(step + 1)}>
          {question}
        </button>
      ) : (
        <strong className="filed">On the record</strong>
      )}
    </div>
  );
}

export function RobotSupport() {
  const [step, advance] = useState(0);
  const [line, action] = [
    ["For technical support, please take a number.", "Take a number"],
    ["Your number is 1. Now serving 0.", "Wait faster"],
    ["You are first in line. We need someone at the desk.", "Get behind the desk"],
    ["The phone is ringing.", "Answer it"],
    ["It’s you. You’ve been on hold the whole time.", "Transfer to a human"],
    ["To speak to a human, please verify that you are one."],
  ][step];
  return (
    <div className="support">
      <p>{line}</p>
      {action && (
        <button className="follow-up" onClick={() => advance(step + 1)}>
          {action}
        </button>
      )}
    </div>
  );
}
