# Rollback – AirSense F4

- **Data:** 7 dhjetor 2026
- **Shërbimi:** dashboard-service
- **Mjedisi:** Kubernetes lokal (kind)

## Metodologjia

Qëllimi i testimit ishte verifikimi i rikthimit të shërbimit në një konfigurim funksional pas një përditësimi të dështuar.

Fillimisht, readiness probe u ndryshua nga `/ready` në `/not-ready`, duke krijuar revision 11.

```bash
kubectl patch deployment dashboard-service --type=strategic -p '{"spec":{"template":{"spec":{"containers":[{"name":"dashboard-service","readinessProbe":{"httpGet":{"path":"/not-ready","port":3003}}}]}}}}'
```

Për verifikimin e dështimit u ekzekutua:

```bash
kubectl rollout status deployment/dashboard-service --timeout=45s
```

Pas përfundimit të kohës së pritjes, u realizua rikthimi në konfigurimin funksional të revision 10:

```bash
kubectl rollout undo deployment/dashboard-service --to-revision=10
kubectl rollout status deployment/dashboard-service --timeout=120s
```

Gjendja e sistemit pas rollback-ut u verifikua përmes komandave:

```bash
kubectl get pods
kubectl get deployments
kubectl get deployment dashboard-service -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}'
```

## Rezultatet

| Treguesi | Rezultati |
|---|---|
| Revision me konfigurim të gabuar | 11 |
| Revision funksional i rikthyer | 10 |
| Rollout me konfigurim të gabuar | Timeout pas 45 sekondave |
| Rollback | Përfundoi me sukses |
| Readiness probe pas rollback-ut | `/ready` |
| Deployment-et funksionale | 5/5 |
| Dashboard Service | 1/1 Ready |

## Analiza

Konfigurimi i gabuar pengoi Pod-in e ri të arrinte gjendjen Ready. Përmes mekanizmit të rollback-ut në Kubernetes, u rikthye konfigurimi i mëparshëm funksional.

Gjatë rikthimit u shfaq një paralajmërim lidhur me anotimin `last-applied-configuration`, por ai nuk pengoi përfundimin e rollback-ut.

Në kontrollin përfundimtar, të gjitha Deployment-et rezultuan funksionale, ndërsa Pod-i me konfigurim të gabuar ishte në proces të terminimit.

Testimi verifikoi rikthimin e konfigurimit dhe gjendjen e Deployment-eve, por nuk përfshiu matjen e vazhdimësisë së kërkesave HTTP gjatë rollback-ut.

## Përfundim

Testimi i rollback-ut përfundoi me sukses. U verifikua mundësia e rikthimit të dashboard-service në një konfigurim funksional pas një rollout-i të dështuar, duke konfirmuar mekanizmin e rikuperimit të Kubernetes.