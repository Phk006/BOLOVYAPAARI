# Bolovyapaari — System Architecture

This diagram is a repository-native, editable Mermaid version of the architecture diagram supplied for the project.

```mermaid
flowchart TB
  subgraph Actors["People and entry points"]
    S((Shopkeeper))
    D((Distributor))
    C((Customer))
  end

  subgraph Experience["Application experience"]
    Dash[Role dashboards]
  end
  S -->|uses workspace| Dash
  D -->|uses workspace| Dash
  C -->|uses storefront| Dash

  subgraph Commerce["Customer commerce"]
    Catalog["Catalogue and orders<br/>route.ts"]
    Updates["Order updates<br/>route.ts"]
    Creation["Order creation<br/>route.ts"]
  end
  subgraph Voice["Voice input"]
    VoiceUI["Voice assistant UI"]
    Parser["Voice command parser"]
    Local["Local Whisper client<br/>local-whisper.ts"]
    Transcribe["Transcription API<br/>route.ts"]
    Whisper["Whisper service<br/>main.py"]
    VoiceUI -->|submits command| Parser
    VoiceUI -->|captures speech| Local
    Local -->|sends audio| Transcribe
    Transcribe -->|forwards audio| Whisper
  end
  subgraph Wholesale["Wholesale replenishment"]
    Requests["Replenishment requests<br/>route.ts"]
    Lifecycle["Wholesale lifecycle<br/>route.ts"]
  end
  subgraph Security["Role and session"]
    Checks["Role checks<br/>require-role.ts"]
    SessionAPI["Session API<br/>route.ts"]
    Signed["Signed sessions<br/>session.ts"]
    Checks -->|validates role| Signed
    SessionAPI -->|reads session| Signed
  end
  Activity["Activity logging<br/>activity.ts"]
  DB["Database transactions<br/>db.ts"]
  PG[("PostgreSQL commerce data<br/>001_schema.sql")]

  Dash -->|loads dashboard| Catalog
  Dash -->|updates orders| Updates
  Dash -->|submits basket| Creation
  Dash -->|renders assistant| VoiceUI
  Dash -->|requests stock| Requests
  Dash -->|manages replenishment| Lifecycle

  Catalog -->|checks customer| Activity
  Updates -->|logs update| Activity
  Creation -->|logs order| Activity
  Requests -->|logs request| Activity
  Lifecycle -->|logs changes| Activity

  Catalog -->|updates order| DB
  Updates -->|writes order| DB
  Creation --> DB
  Requests -->|creates request| DB
  Lifecycle -->|updates lifecycle| DB

  Catalog --> Checks
  Updates --> Checks
  Creation --> Checks
  Requests --> Checks
  Lifecycle --> Checks
  Dash --> SessionAPI
  Voice --> Checks
  Activity --> DB
  DB -->|reads and writes| PG
```

## Component map

| Area | Responsibility | Main files shown in the supplied diagram |
|---|---|---|
| Application experience | Role-specific entry points for shopkeepers, distributors and customers | Role dashboards |
| Customer commerce | Catalogue, order updates and order creation | `route.ts` handlers |
| Voice input | Voice UI, command parsing, local speech capture and transcription | `local-whisper.ts`, transcription `route.ts`, Whisper `main.py` |
| Wholesale replenishment | Replenishment requests and wholesale lifecycle | `route.ts` handlers |
| Role and session | Role authorization and signed session handling | `require-role.ts`, session `route.ts`, `session.ts` |
| Activity and persistence | Activity events, database transactions and PostgreSQL storage | `activity.ts`, `db.ts`, `001_schema.sql` |

> File names and boundaries above follow the supplied architecture illustration. Check the current source tree before treating every label as an exact path.
