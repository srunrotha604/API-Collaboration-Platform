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
            steps {
                script {
                    if (env.BRANCH_NAME == 'main') {
                        sh """
                            sudo /usr/local/sbin/apihub-deploy ${IMAGE_TAG}
                        """
                    } else {
                        echo "No deployment for branch: ${env.BRANCH_NAME}"
                    }
                }
            }
        }

        stage('Verify') {
            when {
                branch 'main'
            }
            steps {
                sh """
                    sudo /usr/local/sbin/apihub-verify ${IMAGE_TAG}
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
