pipeline {
    agent any

    environment {
        API_IMAGE   = 'rotha2002/apihub-api'
        WEB_IMAGE   = 'rotha2002/apihub-web'
        IMAGE_TAG   = "${env.GIT_COMMIT}"
        DEPLOY_PATH = '/var/jenkins_home/deploy/apihub'
    }

    stages {

        // Uses SQLite in-memory — no MySQL or external DB needed.
        stage('Test — Backend') {
            steps {
                sh '''
                    set -e
                    NETWORK=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}' chabhouy-jenkins)
                    docker run --rm \
                        --volumes-from chabhouy-jenkins \
                        -w "$WORKSPACE" \
                        -v nuget-cache:/root/.nuget/packages \
                        --network "$NETWORK" \
                        -e Jwt__Key=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
                        -e ASPNETCORE_ENVIRONMENT=Development \
                        mcr.microsoft.com/dotnet/sdk:10.0 \
                        dotnet test backend/tests/ApiHub.Tests/ApiHub.Tests.csproj \
                            --configuration Release \
                            --logger "console;verbosity=minimal"
                '''
            }
        }

        // CI build check: localhost URL satisfies the HTTPS guard in next.config.ts.
        stage('Test — Web') {
            steps {
                sh '''
                    set -e
                    NETWORK=$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}' chabhouy-jenkins)
                    docker run --rm \
                        --volumes-from chabhouy-jenkins \
                        -w "$WORKSPACE" \
                        --network "$NETWORK" \
                        -e NEXT_PUBLIC_API_URL=http://localhost:5072 \
                        node:22-alpine \
                        sh -c "npm ci && rm -rf apps/web/.next && NODE_ENV=production npm run build --workspace=@apihub/web"
                '''
            }
        }

        // NEXT_PUBLIC_API_URL is baked into the Next.js bundle at build time.
        // Add it to ${DEPLOY_PATH}/.env:  NEXT_PUBLIC_API_URL=https://api.apihub.chabhouy.com
        stage('Build') {
            steps {
                sh """
                    docker build \
                        -t ${API_IMAGE}:${IMAGE_TAG} \
                        backend/src/ApiHub.Api
                """
                sh """
                    . \${DEPLOY_PATH}/.env
                    docker build \
                        -t ${WEB_IMAGE}:${IMAGE_TAG} \
                        --build-arg NEXT_PUBLIC_API_URL=\${NEXT_PUBLIC_API_URL} \
                        -f apps/web/Dockerfile \
                        .
                """
            }
        }

        stage('Push') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'dockerhub-credentials',
                    usernameVariable: 'DOCKERHUB_USER',
                    passwordVariable: 'DOCKERHUB_TOKEN'
                )]) {
                    sh '''
                        echo "$DOCKERHUB_TOKEN" | docker login \
                            -u "$DOCKERHUB_USER" \
                            --password-stdin
                    '''
                    sh """
                        docker push ${API_IMAGE}:${IMAGE_TAG}
                        docker push ${WEB_IMAGE}:${IMAGE_TAG}
                    """
                }
            }
        }

        stage('Deploy') {
            when {
                expression { env.GIT_BRANCH == 'origin/main' || env.BRANCH_NAME == 'main' }
            }
            steps {
                sh """
                    set -e
                    mkdir -p \${DEPLOY_PATH}

                    # Always sync compose file from repo
                    cp docker-compose.prod.yml \${DEPLOY_PATH}/docker-compose.yml

                    # Stamp the new image tag into the env file
                    sed -i 's|^APIHUB_IMAGE_TAG=.*|APIHUB_IMAGE_TAG=${IMAGE_TAG}|' \${DEPLOY_PATH}/.env

                    COMPOSE="docker compose -f \${DEPLOY_PATH}/docker-compose.yml --env-file \${DEPLOY_PATH}/.env"

                    # Pull new images (fail fast before touching running containers)
                    APIHUB_IMAGE_TAG=${IMAGE_TAG} \$COMPOSE pull api web

                    # Rolling restart: API first, then Web
                    APIHUB_IMAGE_TAG=${IMAGE_TAG} \$COMPOSE up -d --no-deps --remove-orphans api
                    sleep 15
                    APIHUB_IMAGE_TAG=${IMAGE_TAG} \$COMPOSE up -d --no-deps web
                """
            }
        }

        stage('Verify') {
            when {
                expression { env.GIT_BRANCH == 'origin/main' || env.BRANCH_NAME == 'main' }
            }
            steps {
                sh """
                    sleep 15
                    docker exec apihub-api curl -sf http://localhost:8080/health/live \
                        && echo 'API OK'
                    docker exec apihub-web wget -qO- http://localhost:3000/ \
                        | grep -q '<!DOCTYPE html' && echo 'Web OK'
                """
            }
        }
    }

    post {
        always {
            sh 'docker logout || true'
        }
        failure {
            echo "Pipeline failed on branch ${env.BRANCH_NAME}. Previous image tags retained for rollback."
        }
    }
}
