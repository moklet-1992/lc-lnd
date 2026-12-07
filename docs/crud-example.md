# CRUD with `include` — library example

This is a beginner example. One author has many books. `include` loads that related row in the same query, so a book response also contains its author.

`PrismaService` is already global in this project. A new module only needs to inject it.

## 1. Schema

Add these models to `prisma/schema.prisma`, then run your usual Prisma migrate and generate.

```prisma
model Author {
  id    Int    @id @default(autoincrement())
  name  String
  books Book[]
}

model Book {
  id       Int    @id @default(autoincrement())
  title    String
  authorId Int
  author   Author @relation(fields: [authorId], references: [id])
}
```

`authorId` is the foreign key stored on `books`. `author` is the relation Prisma uses in `include`.

| authors | books |
|---|---|
| id, name | id, title, author_id |

One author row can be referenced by many book rows.

## 2. What `include` changes

A read without `include` returns the book columns only:

```json
{
  "id": 1,
  "title": "Laskar Pelangi",
  "authorId": 1
}
```

The same read with `include: { author: true }` adds the related author:

```json
{
  "id": 1,
  "title": "Laskar Pelangi",
  "authorId": 1,
  "author": {
    "id": 1,
    "name": "Andrea Hirata"
  }
}
```

`where` filters rows. `include` attaches related rows. A query can use both.

## 3. Service

`src/books/books.service.ts`

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  createAuthor(name: string) {
    return this.prisma.author.create({
      data: { name },
    });
  }

  createBook(title: string, authorId: number) {
    return this.prisma.book.create({
      data: { title, authorId },
      include: { author: true },
    });
  }

  findAll() {
    return this.prisma.book.findMany({
      include: { author: true },
      orderBy: { id: 'asc' },
    });
  }

  findByAuthor(authorId: number) {
    return this.prisma.book.findMany({
      where: { authorId },
      include: { author: true },
    });
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: { author: true },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    return book;
  }

  update(id: number, title: string) {
    return this.prisma.book.update({
      where: { id },
      data: { title },
      include: { author: true },
    });
  }

  remove(id: number) {
    return this.prisma.book.delete({
      where: { id },
      include: { author: true },
    });
  }
}
```

`create`, `update`, and `delete` also accept `include`. The relation is still loaded for the JSON you return. The write itself only changes the book row.

## 4. Controller

`src/books/books.controller.ts`

```typescript
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { BooksService } from './books.service.js';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Post('authors')
  createAuthor(@Body('name') name: string) {
    return this.booksService.createAuthor(name);
  }

  @Post()
  createBook(
    @Body('title') title: string,
    @Body('authorId', ParseIntPipe) authorId: number,
  ) {
    return this.booksService.createBook(title, authorId);
  }

  @Get()
  findAll() {
    return this.booksService.findAll();
  }

  @Get('author/:authorId')
  findByAuthor(@Param('authorId', ParseIntPipe) authorId: number) {
    return this.booksService.findByAuthor(authorId);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body('title') title: string,
  ) {
    return this.booksService.update(id, title);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.remove(id);
  }
}
```

Put `@Get('author/:authorId')` above `@Get(':id')`. Nest matches routes from top to bottom, and `author` would otherwise be read as an id.

## 5. Module

`src/books/books.module.ts`

```typescript
import { Module } from '@nestjs/common';
import { BooksController } from './books.controller.js';
import { BooksService } from './books.service.js';

@Module({
  controllers: [BooksController],
  providers: [BooksService],
})
export class BooksModule {}
```

Import `BooksModule` in `AppModule`. `PrismaModule` is already imported there and is global, so `BooksService` can inject `PrismaService`.

## 6. Call the API in this order

**Create the author**

`POST /books/authors`

```json
{ "name": "Andrea Hirata" }
```

```json
{ "id": 1, "name": "Andrea Hirata" }
```

**Create the book**

`POST /books`

```json
{ "title": "Laskar Pelangi", "authorId": 1 }
```

```json
{
  "id": 1,
  "title": "Laskar Pelangi",
  "authorId": 1,
  "author": { "id": 1, "name": "Andrea Hirata" }
}
```

**List books**

`GET /books`

Every item includes `author`.

**List books of one author**

`GET /books/author/1`

This is `where` and `include` together. `where` keeps `authorId = 1`. `include` still adds the author object.

**Read one book**

`GET /books/1`

An unknown id returns 404.

**Update the title**

`PATCH /books/1`

```json
{ "title": "Laskar Pelangi (Revised)" }
```

The response still includes `author`.

**Delete the book**

`DELETE /books/1`

The response is the deleted book, including `author`.

## 7. Include from the author side

The same relation can be loaded from the parent. This returns one author and the array of books.

```typescript
findAuthorWithBooks(id: number) {
  return this.prisma.author.findUnique({
    where: { id },
    include: { books: true },
  });
}
```

```json
{
  "id": 1,
  "name": "Andrea Hirata",
  "books": [
    { "id": 1, "title": "Laskar Pelangi", "authorId": 1 }
  ]
}
```

Use `include: { author: true }` on a book when you want the parent. Use `include: { books: true }` on an author when you want the children.
