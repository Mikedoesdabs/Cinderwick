export type CutsceneKind = 'opening' | 'ending';

export interface CutsceneLine {
  speaker: string;
  text: string;
}

export const CUTSCENE_SCRIPTS: Record<CutsceneKind, CutsceneLine[]> = {
  opening: [
    {
      speaker: '',
      text: 'He stopped coming down from the tower years ago. Stopped eating. Stopped blinking. Just listened to the gears.',
    },
    {
      speaker: '',
      text: 'When the town finally broke the door in, the man was gone—only something wearing his coat and a wooden clock where his face used to be.',
    },
    {
      speaker: '',
      text: 'We dared each other to touch the gate tonight. Just for a laugh.',
    },
    {
      speaker: 'Friend',
      text: 'Wait—did that thing just move in the window? No, no, NO—I’m out!',
    },
    {
      speaker: '',
      text: 'I tripped in the wet grass. By the time I got back to my feet, the iron gate was already slamming shut.',
    },
    {
      speaker: 'Boy',
      text: 'Hey! Stop! Don’t leave me in here!',
    },
    {
      speaker: 'Boy',
      text: '...I can hear them running down the hill. The lock is on the outside. Something inside is already ticking.',
    },
  ],
  ending: [
    {
      speaker: '',
      text: 'His burning head hits the stone floor and rolls until the ticking finally stops.',
    },
    {
      speaker: '',
      text: 'Somewhere behind the silence, a heavy iron latch gives way with a slow groan.',
    },
    {
      speaker: 'Boy',
      text: 'It’s dead... the door is open.',
    },
    {
      speaker: '',
      text: 'He doesn’t look back once. He walks out into the gray morning, smelling of ash and wet iron.',
    },
  ],
};
