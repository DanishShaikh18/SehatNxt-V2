export interface DailyRoomResult {
  url: string;
  name: string;
}

/**
 * Creates a unique video room using the Daily.co API.
 * @param roomName The desired name for the video room.
 * @returns A promise resolving to the URL and name of the created room.
 */
export async function createDailyRoom(roomName: string): Promise<DailyRoomResult> {
  const apiKey = process.env.DAILY_API_KEY;
  if (!apiKey) {
    throw new Error("DAILY_API_KEY is not defined in the environment variables");
  }

  const response = await fetch("https://api.daily.co/v1/rooms", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      name: roomName,
      properties: {
        enable_chat: true,
        start_video_off: false,
        start_audio_off: false,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Daily.co API error: ${response.statusText} - ${errorText}`);
  }

  const data = (await response.json()) as { url: string; name: string };
  return {
    url: data.url,
    name: data.name,
  };
}
