import { expect, test } from 'vitest';
import { isPublicAddress } from '../src/imports/public-fetch.js';

test.each(['127.0.0.1', '10.0.0.1', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fc00::1', 'fd12::1', 'fe80::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '::ffff:a9fe:a9fe', 'nonsense'])(
  '%s is not public',
  address => expect(isPublicAddress(address)).toBe(false),
);

test.each(['93.184.215.14', '8.8.8.8', '172.32.0.1', '2606:2800:220:1:248:1893:25c8:1946', '::ffff:5db8:d70e'])('%s is public', address =>
  expect(isPublicAddress(address)).toBe(true),
);
