#!/bin/bash
# Gets the frameworks ready in $REC, so that every version of every puzzle can be run for real.
# setup.sh node python go rust spring laravel
set -euo pipefail
REC=${REC:-/tmp/rec}
mkdir -p "$REC/v"
for what in "$@"; do
  case $what in
    node)
      mkdir -p "$REC/node/v" && cd "$REC/node" && npm init -y > /dev/null
      npm i --no-audit --no-fund express@5 @nestjs/common @nestjs/core @nestjs/platform-express class-validator class-transformer reflect-metadata rxjs elysia typescript @types/node ;;
    python)
      mkdir -p "$REC/py/v" && cd "$REC/py" && python3 -m venv . && ./bin/pip -q install fastapi uvicorn ;;
    go)
      mkdir -p "$REC/go/v" && cd "$REC/go" && go mod init shop
      printf 'package main\n\nimport (\n\t_ "github.com/gin-gonic/gin"\n\t_ "github.com/gofiber/fiber/v3"\n)\n\nfunc main() {}\n' > main.go
      go get github.com/gin-gonic/gin@latest github.com/gofiber/fiber/v3@latest && go build -o /dev/null . ;;
    rust)
      mkdir -p "$REC/rust/src/bin" && cd "$REC/rust"
      printf '[package]\nname = "shop"\nversion = "0.1.0"\nedition = "2024"\n\n[dependencies]\naxum = "0.8"\nactix-web = "4"\ntokio = { version = "1", features = ["full"] }\nserde = { version = "1", features = ["derive"] }\nserde_json = "1"\nfutures = "0.3"\n\n[profile.dev]\ndebug = 0\nincremental = false\n' > Cargo.toml
      echo 'fn main() {}' > src/bin/warm.rs && cargo build -q ;;
    spring)
      mkdir -p "$REC/spring/v" && cd "$REC/spring"
      v=$(curl -fsS https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot/maven-metadata.xml | sed -nE 's:.*<version>([0-9]+\.[0-9]+\.[0-9]+)</version>.*:\1:p' | sort -V | tail -1)
      echo "Spring Boot $v"
      web=spring-boot-starter-web; [ "${v%%.*}" -ge 4 ] && web=spring-boot-starter-webmvc
      cat > pom.xml <<X
<project xmlns="http://maven.apache.org/POM/4.0.0"><modelVersion>4.0.0</modelVersion>
<parent><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-parent</artifactId><version>$v</version></parent>
<groupId>shop</groupId><artifactId>shop</artifactId><version>1</version>
<dependencies>
<dependency><groupId>org.springframework.boot</groupId><artifactId>$web</artifactId></dependency>
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-validation</artifactId></dependency>
</dependencies></project>
X
      mvn -q -B dependency:copy-dependencies -DoutputDirectory=lib && ls lib | wc -l ;;
    laravel)
      mkdir -p "$REC/laravel/v" && cd "$REC/laravel"
      composer create-project --no-interaction --prefer-dist --quiet laravel/laravel app && cd app
      sed -i -E 's/^APP_DEBUG=.*/APP_DEBUG=false/;s/^APP_ENV=.*/APP_ENV=production/;s/^LOG_CHANNEL=.*/LOG_CHANNEL=stderr/;s/^SESSION_DRIVER=.*/SESSION_DRIVER=array/;s/^CACHE_STORE=.*/CACHE_STORE=array/;s/^DB_CONNECTION=.*/DB_CONNECTION=sqlite/' .env
      echo 'DB_DATABASE=:memory:' >> .env
      # These small APIs have no forms, so there is nothing that could be forged.
      cat > /tmp/csrf.php <<'X'
<?php
$f = 'bootstrap/app.php';
$n = preg_replace('/(withMiddleware\(function \(Middleware \$middleware\)(?:: void)? \{)[^}]*\}/', '$1 $middleware->validateCsrfTokens(except: ["*"]); }', file_get_contents($f), 1, $c);
if (!$c) { fwrite(STDERR, file_get_contents($f)); exit(1); }
file_put_contents($f, $n);
X
      php /tmp/csrf.php
      cat > app/Customer.php <<'X'
<?php
namespace App;
class Customer extends \Illuminate\Database\Eloquent\Model { public $timestamps = false; protected $guarded = []; }
X
      cat > app/Order.php <<'X'
<?php
namespace App;
class Order extends \Illuminate\Database\Eloquent\Model {
    public $timestamps = false;
    protected $guarded = [];
    public function customer() { return $this->belongsTo(Customer::class); }
}
X
      cat > app/Shop.php <<'X'
<?php
namespace App;
use Illuminate\Support\Facades\Schema;
class Shop {
    /** Three orders of two customers. */
    public static function fill(): void {
        Schema::create('customers', function ($t) { $t->id(); $t->string('name'); });
        Schema::create('orders', function ($t) { $t->id(); $t->foreignId('customer_id'); });
        foreach (['Ana', 'Ben'] as $n) Customer::create(['name' => $n]);
        foreach ([1, 2, 1] as $c) Order::create(['customer_id' => $c]);
    }
}
X
      php artisan --version ;;
    *) echo "What is $what?" && exit 1 ;;
  esac
done
