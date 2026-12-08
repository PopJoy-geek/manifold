import { format } from '../diagram.js';

export function frameReadout(observer, t) {
  const vec = v => '(' + v.map(x => format(x)).join(', ') + ')';
  const residual = observer.diagnostics;
  return ['U', 'e1', 'e2', 'e3'].map(k => k + ' = ' + vec(observer.frame[k].components)).concat(
    t('标架测得的切向量', 'Tangent in this frame') + ' = ' + vec(observer.measured),
    t('单位 / 正交 / 空间残差', 'Unit / orthogonal / spatial residuals') + '\n' +
    vec([residual.timelikeNormalizationResidual, residual.orthogonalityResidual, residual.spatialOrthonormalityResidual])).join('\n');
}
