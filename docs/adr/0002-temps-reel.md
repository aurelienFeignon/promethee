# ADR 0002 — Mises à jour en temps réel

Statut accepté pour la collaboration sur les projets, étendu à l’inventaire de l’atelier et aux nomenclatures en phase 7.

| Décision                 | Motif et conséquence                                                                                                                                                                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server-Sent Events       | Le navigateur n’a besoin que de recevoir des avis : les écritures passent déjà par l’API REST. SSE fonctionne en HTTP simple, se reconnecte seul et traverse Caddy et nginx sans protocole supplémentaire. WebSocket et l’interrogation périodique sont écartés. |
| Flux unique par session  | `GET /api/v1/events` exige une session valide. Le flux se ferme à la déconnexion ou à l’expiration de la session. Le nombre de flux ouverts par compte est limité.                                                                                               |
| Avis sans données        | Un événement ne porte que des identifiants, une version et l’auteur. Le client relit les données par les routes habituelles, qui appliquent les droits. Le flux ne constitue ni une seconde source de vérité ni un canal de fuite.                               |
| Diffusion en mémoire     | L’API tourne en une seule instance sur SQLite. Un émetteur interne publie après chaque écriture validée. Plusieurs instances exigeraient un bus partagé et une révision de cet ADR.                                                                              |
| Reprise par invalidation | Après une reconnexion, le client invalide ses requêtes actives au lieu de rejouer les événements manqués. Les événements ne sont pas conservés.                                                                                                                  |
| Version toujours requise | Les avis réduisent les conflits sans les supprimer. La version de chaque tâche, article ou ligne de nomenclature reste la protection contre l’écrasement.                                                                                                        |
| Proxy                    | L’API envoie `X-Accel-Buffering: no`, que nginx applique sans changer sa configuration. Un commentaire toutes les 25 secondes maintient la connexion ouverte sous le délai de lecture par défaut de 60 secondes.                                                 |

## Amendement (25/12/2026)

Décidé par Aurélien avec l’ADR 0006. Les lignes ci-dessus restent valables pour le bus.

- **Flux de l’assistant.** La réponse à `POST /api/v1/agent/conversations/:id/messages` est un flux `text/event-stream` **propre à la requête**, distinct de `GET /api/v1/events`. Il porte le texte du tour et se ferme à la fin du tour, à l’arrêt demandé, au retrait du privilège ou à l’expiration de la session. Il garde `X-Accel-Buffering: no` et le commentaire toutes les 25 secondes. Un seul tour est en cours par conversation. Le message est enregistré par morceaux : après une coupure, y compris l’expiration du jeton Access, le client relit la conversation par REST.
- **Le bus reste sans données.** Il ne porte que des identifiants : `agent.proposal.pending`, `agent.message.completed`, puis `fabrication.job.updated` avec sa version si le tranchage serveur arrive. Aucun texte de conversation n’y passe.
- **Droits.** `GET /api/v1/events` est refusé à un compte en attente. Un compte ne reçoit que les types d’avis que ses privilèges lui permettent de lire : `can()` est réévalué à chaque avis, et les flux d’un compte se ferment à la révocation d’un de ses privilèges (ADR 0003).
- **Diffusion en mémoire.** Inchangée : seule l’API publie.
