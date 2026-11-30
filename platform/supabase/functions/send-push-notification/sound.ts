// S1-3: o chamado do cliente é discreto por padrão: a equipe recebe vibrando, sem som.
// No Android o som vem do canal, então o chamado usa o canal sem som que o app da equipe cria.
export const QUIET_CHANNEL = "noowe-staff-quiet";

export function isDiscreet(payload: { data?: Record<string, unknown> }): boolean {
  return payload.data?.taskKind === "call.created" || payload.data?.discreet === true;
}

export function fcmChannel(payload: { data?: Record<string, unknown> }): { channel_id: string; sound?: string } {
  return isDiscreet(payload) ? { channel_id: QUIET_CHANNEL } : { channel_id: "noowe-default", sound: "default" };
}

export function expoSound(payload: { data?: Record<string, unknown> }): { sound: string | null; channelId?: string } {
  return isDiscreet(payload) ? { sound: null, channelId: QUIET_CHANNEL } : { sound: "default" };
}
