import type { Metadata } from "next";

import { GuestNote } from "@/components/guest-note";
import { LinkButton } from "@/components/link-button";
import { LinkTabs } from "@/components/link-tabs";
import { Page, PageTitle } from "@/components/page";
import { TextLink } from "@/components/text";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { boardPeriods, type BoardPeriod } from "@/domain/leaderboard";
import { requireUser } from "@/lib/session";
import { getBoard, getNickname, type BoardRow } from "@/services/leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };

const labels: Record<BoardPeriod, string> = { week: "This week", month: "This month", all: "All time" };

export default async function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  const user = await requireUser();
  const wanted = (await searchParams).period;
  const period = boardPeriods.find((p) => p === wanted) ?? "week";
  const [rows, nickname] = await Promise.all([getBoard(user.id, period), getNickname(user.id)]);
  return (
    <Page>
      <header>
        <TextLink href="/progress">Progress</TextLink>
        <PageTitle>Leaderboard</PageTitle>
      </header>
      <LinkTabs
        label="Period"
        items={boardPeriods.map((p) => ({ href: `/leaderboard?period=${p}`, label: labels[p], isCurrent: p === period }))}
      />
      {user.isAnonymous ? (
        <GuestNote>Guests can look at the board. With an account you choose a nickname and get a place of your own.</GuestNote>
      ) : (
        <OwnPlace nickname={nickname} own={rows.find((row) => row.isOwn)} />
      )}
      {rows.length ? <Board rows={rows} /> : <p className="text-muted-foreground">Nobody has points here yet.</p>}
      <p className="text-muted-foreground">
        Only your first answer to a multiple-choice question counts. Repeated questions, flashcards and open prompts earn personal points
        only, and so do answers that come faster than anyone can read. Weeks start on Monday, weeks and months at midnight UTC.
      </p>
    </Page>
  );
}

function OwnPlace({ nickname, own }: { nickname: string | null; own: BoardRow | undefined }) {
  if (!nickname)
    return (
      <div className="flex flex-col items-start gap-3">
          <p>You are not on the board. Join with a nickname, and leave whenever you like.</p>
          <LinkButton href="/settings#leaderboard" variant="outline">
            Join the leaderboard
          </LinkButton>
      </div>
    );
  return (
    <p className="text-lg">
      {own ? (
        <>
          You are in place <strong>{own.place}</strong> with {own.points} points.
        </>
      ) : (
        "You have no points here yet. Answer a new question to get a place."
      )}
    </p>
  );
}

const Board = ({ rows }: { rows: BoardRow[] }) => (
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Place</TableHead>
        <TableHead className="w-full">Nickname</TableHead>
        <TableHead className="text-right">Points</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {rows.map(({ nickname, points, place, isOwn }) => (
        <TableRow key={nickname} data-state={isOwn ? "selected" : undefined}>
          <TableCell className="tabular-nums">{place}</TableCell>
          <TableCell>
            <span className="flex items-center gap-2">
              {nickname}
              {isOwn && <Badge>You</Badge>}
            </span>
          </TableCell>
          <TableCell className="text-right tabular-nums">{points}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);
