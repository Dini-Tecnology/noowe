import { strict as assert } from "node:assert";
import { expoSound, fcmChannel } from "./sound.ts";

Deno.test("S1-3: chamado vai pelo canal sem som; o resto toca", () => {
  const call = { data: { taskKind: "call.created" } };
  assert.deepEqual(fcmChannel(call), { channel_id: "noowe-staff-quiet" });
  assert.deepEqual(expoSound(call), { sound: null, channelId: "noowe-staff-quiet" });
  assert.equal(fcmChannel({ data: {} }).sound, "default");
  assert.equal(expoSound({}).sound, "default");
});
