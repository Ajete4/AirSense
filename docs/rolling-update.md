# Rolling Update – AirSense F3
- **Data:** 2 dhjetor 2026
- **Shërbimi:** dashboard-service
- **Mjedisi:** Kubernetes lokal (kind)

## Metodologjia

Matja u realizua duke dërguar kërkesa të vazhdueshme HTTP GET te endpoint-i `/alerts`, përmes port-forward në portën lokale 3004.

Komanda për lidhjen:

```powershell
kubectl port-forward svc/dashboard-service 3004:3003
```

Gjatë dërgimit të kërkesave u ekzekutua:

```powershell
kubectl rollout restart deployment/dashboard-service
kubectl rollout status deployment/dashboard-service --timeout=120s
```

Matja zgjati 45 sekonda.

## Rezultatet

| Treguesi | Rezultati |
|---|---:|
| Kërkesa gjithsej | 329 |
| Përgjigje të suksesshme (2xx) | 326 |
| Gabime HTTP 5xx | 0 |
| Gabime të tjera HTTP | 0 |
| Gabime lidhjeje | 3 |
| Përqindja e përgjigjeve 2xx | 99.09% |

## Analiza

Deployment-i përfundoi me sukses dhe Kubernetes konfirmoi përfundimin e rollout-it. Gjatë matjes nuk u regjistruan gabime HTTP 5xx.

U regjistruan tri gabime lidhjeje në nivel transporti. Për këtë arsye, testi nuk dëshmon ndërprerje zero të plotë. Meqë matja u krye përmes port-forward lokal, gabimet e lidhjes nuk mund t'i atribuohen me siguri vetëm aplikacionit.

## Përfundim

Rolling update i dashboard-service përfundoi me sukses në Kubernetes. U verifikua rikrijimi i Pod-it dhe vazhdimësia e shumicës së kërkesave gjatë përditësimit. Rezultatet dhe kufizimet e matjes janë dokumentuar për transparencë.