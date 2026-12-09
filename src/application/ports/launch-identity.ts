/** Who opens the game: the Recipely game token (signed in) and this device's guest id. */
export interface LaunchIdentity {
  readonly token: string | null;
  readonly guestId: string;
}
