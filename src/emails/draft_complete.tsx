import {
  Body,
  Head,
  Html,
  Text,
} from 'react-email';

type DraftCompleteEmailProps = {
  pickNumber?: number;
  teamName?: string;
  playerName?: string;
  pickingTeam?: string;
};

export default function DraftCompleteEmail(_props: DraftCompleteEmailProps) {
  return (
    <Html>
      <Head />
      <Body>
        <Text>The 2026 MiL Draft has Completed</Text>
        <Text>Up next is the MaL Draft!</Text>
      </Body>
    </Html>
  );
}