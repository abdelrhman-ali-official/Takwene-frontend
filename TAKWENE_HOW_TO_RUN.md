# Takwene --- How to Run

This guide explains how to run the Takwene Angular frontend and .NET 8
Web API locally.

## 1. Prerequisites

Install the following:

-   .NET 8 SDK
-   Node.js (LTS recommended) and npm
-   SQL Server LocalDB (for the configured local development database)
-   Git

Verify the installations:

``` powershell
dotnet --version
node --version
npm --version
```

The backend was verified with .NET SDK `8.0.421`.

## 2. Clone the repositories

The backend and frontend are maintained in separate GitHub repositories.

``` powershell
git clone https://github.com/abdelrhman-ali-official/Takwene-frontend
git clone https://github.com/abdelrhman-ali-official/Takwene-backend
```

Open two terminals: one for the backend and one for the frontend.

------------------------------------------------------------------------

## 3. Run the Backend (.NET 8)

### 3.1 Restore dependencies

Open a terminal in the backend repository root (the directory containing
`Start.sln`):

``` powershell
dotnet restore Start.sln
```

### 3.2 Configure the database connection

The application reads its SQL Server connection string from:

``` text
ConnectionStrings:DefaultSQLConnection
```

For local development, configure it to point to your SQL Server LocalDB
instance:

``` text
(localdb)\MSSQLLocalDB
```

Set the connection string using .NET User Secrets or an environment
variable. Do not commit database credentials or secrets to Git.

Example using an environment variable in PowerShell (replace the value
with your actual local connection string):

``` powershell
$env:ConnectionStrings__DefaultSQLConnection = "<YOUR_LOCAL_SQL_SERVER_CONNECTION_STRING>"
```

### 3.3 Configure JWT settings

The API requires JWT configuration. Configure these values through User
Secrets or environment variables:

-   `JwtOptions:SecretKey` --- a secret of at least 32 bytes
-   `JwtOptions:Issuer`
-   `JwtOptions:Audience`
-   `JwtOptions:DurationInDays`

Recommended local User Secrets setup:

``` powershell
cd Start
dotnet user-secrets init
dotnet user-secrets set "JwtOptions:SecretKey" "<YOUR_SECRET_KEY_AT_LEAST_32_BYTES>"
dotnet user-secrets set "JwtOptions:Issuer" "https://localhost:5001"
dotnet user-secrets set "JwtOptions:Audience" "Takwene.Api"
dotnet user-secrets set "JwtOptions:DurationInDays" "1"
dotnet user-secrets list
```

Keep the secret private. Never put a real JWT signing key in
`appsettings.json`, Angular environment files, or GitHub.

### 3.4 Apply Entity Framework Core migrations

Return to the backend repository root (the directory containing
`Start.sln`) and run:

``` powershell
dotnet ef database update --project Persistence/Persistence.csproj --startup-project Start/Start.csproj --context Persistence.Data.StoreContext
```

If the `dotnet-ef` command is not installed:

``` powershell
dotnet tool install --global dotnet-ef --version 8.*
```

If it is already installed, update it when needed:

``` powershell
dotnet tool update --global dotnet-ef --version 8.*
```

### 3.5 Start the API

Run the API from the `Start` directory so the host loads its application
settings correctly:

``` powershell
cd Start
dotnet run
```

Use the URL printed by ASP.NET Core in the terminal as the API base URL.
During local verification, the API was also run at:

``` text
http://127.0.0.1:5236
```

If your launch profile prints a different URL or port, use the printed
URL instead.

### 3.6 Obtain a JWT token

1.  Start the API.
2.  Open its Swagger UI if Swagger is enabled in the current
    environment.
3.  Use the registration endpoint to create a user, or the login
    endpoint if a user already exists.
4.  Copy the JWT returned by the login response.
5.  Use the token in Swagger's **Authorize** dialog or let the Angular
    application's authentication flow attach it to protected requests.

Do not publish real tokens or credentials.

------------------------------------------------------------------------

## 4. Run the Frontend (Angular 17)

### 4.1 Install dependencies

Open a terminal in the frontend repository root (the directory
containing `package.json`):

``` powershell
npm install
```

### 4.2 Configure the API base URL

Before starting Angular, make sure the frontend points to the backend
URL that is currently running.

Update the existing API base URL configuration in the project's Angular
environment/configuration files or the existing API configuration
service. Use the actual backend URL printed by `dotnet run`, for
example:

``` text
http://127.0.0.1:5236
```

Do not add a second competing API configuration. Follow the
configuration pattern already present in the frontend repository.

### 4.3 Start Angular

``` powershell
npx ng serve --port 4200
```

Open:

``` text
http://localhost:4200
```

If port `4200` is already in use, you can run the development server on
the alternative port:

``` powershell
npx ng serve --port 4201
```

Then open:

``` text
http://localhost:4201
```

The backend CORS configuration must allow the exact frontend origin
being used.

### 4.4 Build for production

``` powershell
npx ng build
```

Use the generated production build output when deploying the frontend to
Vercel.

------------------------------------------------------------------------

## 5. Run Order

For a normal local development session:

1.  Start SQL Server LocalDB.
2.  Run the backend migrations if the database is new or the schema has
    changed.
3.  Start the .NET API from the `Start` directory.
4.  Configure the Angular API base URL to match the running API.
5.  Start Angular on port `4200` (or `4201` if needed).
6.  Open the frontend and sign in to test protected operations.

## 6. Troubleshooting

### JWT secret configuration error

If the API reports that `JwtOptions:SecretKey` is missing or shorter
than 32 bytes, configure it through User Secrets or the
`JwtOptions__SecretKey` environment variable. Do not solve this by
committing a secret to source control.

### API cannot connect to the database

-   Confirm SQL Server LocalDB is installed and running.
-   Check `ConnectionStrings:DefaultSQLConnection`.
-   Confirm migrations have been applied to the intended database.

### Angular requests fail with CORS errors

-   Confirm the API is running.
-   Confirm Angular is using the correct API base URL.
-   Confirm the exact origin (`http://localhost:4200` or
    `http://localhost:4201`) is allowed by the backend CORS policy.

### API settings are not loaded

Run the API from the `Start` directory:

``` powershell
cd Start
dotnet run
```

The startup project expects its application settings in that working
directory.

------------------------------------------------------------------------

## 7. Repository Links

-   Backend repository: https://github.com/abdelrhman-ali-official/Takwene-backend
-   Frontend repository: https://github.com/abdelrhman-ali-official/Takwene-frontend
-   Deployed frontend: takwene-eg.vercel.app
