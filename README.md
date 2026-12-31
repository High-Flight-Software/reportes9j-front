# Reportes S9J

Configurá las siguientes variables públicas para cada ambiente antes de ejecutar `npm run build`. Usá `.env.local` si trabajás en local.

- `REACT_APP_AUTH_API_URL` indica la URL base de Auth con su prefijo, sin `/auth/login`.
- `REACT_APP_APP_UUID_BACKOFFICE` identifica la aplicación de BackOffice en Auth.
- `REACT_APP_API_URL` indica la URL base de reportes9j-back con el prefijo del proxy si corresponde, sin `/conversations`.

Los dos servicios deben permitir el origen del sitio. Usá HTTPS fuera de localhost. El proxy debe conservar la cabecera Authorization y evitar almacenar en caché las respuestas privadas. Todas las variables REACT_APP se publican en el navegador. No incluyas claves ni credenciales.

El usuario inicia sesión con BackOffice. Antes de mostrar datos, el servidor de reportes valida el acceso a S9J. La página mantiene el token en memoria y consulta los informes cada minuto y al recuperar el foco. Al cerrar sesión, recargar la página o recibir un 401 o 403 se requiere iniciar sesión de nuevo.

Ejecutá `npm ci`, `npm test -- --watchAll=false --runInBand` y `npm run build` para comprobar el proyecto. Las pruebas simulan las dos APIs.

## Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.\
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).
