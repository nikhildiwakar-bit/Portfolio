// The TV camera (Office TV 4.4): the offer's camera slot, the control message and the error texts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_CONSTRAINTS, cameraMid, cameraProblem, readCameraMessage, readControl } from '../../../tv/cast.js';

const offer = (...sections) => ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0'].concat(sections).join('\r\n') + '\r\n';
const screen = 'm=video 9 UDP/TLS/RTP/SAVPF 96\r\nc=IN IP4 0.0.0.0\r\na=mid:0\r\na=sendonly\r\na=rtpmap:96 VP8/90000';
const sound = 'm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=mid:1\r\na=sendonly';
const camera = 'm=video 9 UDP/TLS/RTP/SAVPF 102\r\na=mid:2\r\na=recvonly\r\na=rtpmap:102 H264/90000';
const data = 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=mid:3';

test('cameraMid finds the receive-only video line (the camera slot) and nothing else', () => {
    assert.equal(cameraMid(offer(screen, sound, camera, data)), '2');
    assert.equal(cameraMid(offer(screen, sound, data)), null, 'an older website offers no slot');
    assert.equal(cameraMid(offer(screen, sound.replace('sendonly', 'recvonly'), data)), null, 'audio is never the camera');
    assert.equal(cameraMid(offer(screen, camera, data).replace(/\r\n/g, '\n')), '2', 'plain newlines');
    assert.equal(cameraMid(''), null);
    assert.equal(cameraMid(null), null);
});

test('readControl accepts the camera messages', () => {
    assert.deepEqual(readControl('{"type":"camera","on":true}'), { type: 'camera', on: true });
    assert.deepEqual(readControl('{"type":"camera","state":"available","has":true}'), { type: 'camera', state: 'available', has: true });
    assert.equal(readControl('{"type":"cameras"}'), null);
});

test('readCameraMessage takes camera messages with a description, nothing else', () => {
    const sdp = 'v=0\r\n' + 'a=x\r\n'.repeat(1500); // bigger than readControl allows
    assert.deepEqual(readCameraMessage(JSON.stringify({ type: 'camera', on: true, sdp })), { type: 'camera', on: true, sdp });
    assert.deepEqual(readCameraMessage('{"type":"camera","state":"on"}'), { type: 'camera', state: 'on' });
    assert.equal(readCameraMessage('{"type":"camera","sdp":5}'), null);
    assert.equal(readCameraMessage('{"type":"native","v":1}'), null);
    assert.equal(readCameraMessage('{"type":"camera"' + ' '.repeat(70000) + '}'), null, 'too big');
    assert.equal(readCameraMessage('bye'), null);
    assert.equal(readCameraMessage(null), null);
});

test('cameraProblem explains each getUserMedia failure in plain English', () => {
    assert.match(cameraProblem({ name: 'NotAllowedError' }), /did not allow/);
    assert.match(cameraProblem({ name: 'NotFoundError' }), /No camera was found/);
    assert.match(cameraProblem({ name: 'NotReadableError' }), /busy in another app/);
    assert.equal(cameraProblem(new Error('x')), 'The TV camera could not start.');
    assert.equal(cameraProblem(null), 'The TV camera could not start.');
});

test('the TV camera is video only, at most 720p30', () => {
    assert.equal(CAMERA_CONSTRAINTS.audio, false);
    assert.equal(CAMERA_CONSTRAINTS.video.height.ideal, 720);
    assert.equal(CAMERA_CONSTRAINTS.video.frameRate.max, 30);
});
