import { Inngest, EventSchemas } from "inngest";

export type MildraftEvents = {
  "draft/draft.start": {
    data: {
      draftStart: string;
      draftId: number;
      leagueId?: number;
      leagueName: string;
    };
  };
  "draft/draftStart.changed": {
    data: {
      draftId: number;
      leagueId?: number;
    };
  };
  "draft/turn.started": {
    data: {
      pickId: number;
      draftId: number;
      leagueId?: number;
      turnToken?: string;
    };
  };
  "draft/pick.submitted": {
    data: {
      pickId: number;
      draftId?: number;
    };
  };
};

export const inngest = new Inngest({
  id: "mildraft",
  schemas: new EventSchemas().fromRecord<MildraftEvents>(),
});
