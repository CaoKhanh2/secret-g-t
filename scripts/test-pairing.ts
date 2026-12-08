import { runPairingUnitTests } from '../src/shared/pairing.ts';

console.log('Bắt đầu chạy kiểm thử thuật toán ghép cặp Secret Santa (10.000 vòng, N = 3..200)...');
const result = runPairingUnitTests(10000);

console.log(JSON.stringify(result, null, 2));

if (!result.passed) {
  console.error('KIỂM THỬ THẤT BẠI:', result.sampleError);
  process.exit(1);
}

console.log(
  `THÀNH CÔNG 100%: Đã vượt qua ${result.iterations.toLocaleString('vi-VN')} lượt kiểm thử trong ${result.durationMs}ms.`
);
